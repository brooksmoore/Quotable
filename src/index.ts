import type { Env, GenerateResponse, ErrorResponse, JudgeMode } from "./types.js";
import { validateInput, hardFilter, validateOutput } from "./filter.js";
import { getCached, setCached, MAX_VARIANTS } from "./cache.js";
import { checkRateLimit } from "./ratelimit.js";
import { getProvider, type JudgeResult } from "./llm.js";
import { sampleFewShot, getFallback } from "./bars.js";
import {
  incrementCallCount,
  getCurrentCount,
  logCeilingHit,
  logCeilingWarning,
} from "./spending.js";
import { handleFeedback } from "./feedback.js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-debug-key",
};

function json<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

function err(error: string, code: ErrorResponse["code"], status: number): Response {
  return json<ErrorResponse>({ error, code }, status);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // API routes
    if (url.pathname === "/api/generate" && request.method === "POST") {
      return handleGenerate(request, env);
    }

    if (url.pathname === "/api/feedback" && request.method === "POST") {
      return handleFeedback(request, env);
    }

    // Health check (useful for monitoring)
    if (url.pathname === "/api/health") {
      const count = await getCurrentCount(env.KV);
      const ceiling = parseInt(env.DAILY_LLM_CEILING ?? "1000", 10);
      return json({ status: "ok", llm_calls_today: count, ceiling });
    }

    // Static assets
    return env.ASSETS.fetch(request);
  },
};

/** Falls back to "self" for anything unrecognized, logging once so a typo in the
 *  JUDGE_MODE wrangler var (or a debug override) doesn't fail silently forever. */
function resolveJudgeMode(raw: string | undefined): JudgeMode {
  if (raw === "self" || raw === "separate") return raw;
  if (raw !== undefined) {
    console.warn(`[BAR_GENERATOR][JUDGE_MODE] Unrecognized JUDGE_MODE="${raw}", using "self".`);
  }
  return "self";
}

/** Maps a self-rank winner index (into the raw candidate list) onto its position in the
 *  post-filter survivors list. Falls back to 0 if the winning candidate didn't survive. */
function mapWinnerToSurvivors(candidates: string[], winnerIndex: number, survivors: string[]): number {
  const winnerText = candidates[winnerIndex];
  if (winnerText == null) return 0;
  const i = survivors.indexOf(winnerText);
  return i >= 0 ? i : 0;
}

async function handleGenerate(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);

  // Debug mode: bypasses cache, returns the full candidate slate. Requires a matching
  // x-debug-key header so it can't be triggered by arbitrary public traffic.
  const debug =
    url.searchParams.get("debug") === "1" &&
    !!env.DEBUG_KEY &&
    request.headers.get("x-debug-key") === env.DEBUG_KEY;

  // Debug-only compare mode: generate once, then rank the SAME survivors both ways (self
  // self-rank + a separate judge call) so the two judging styles are comparable instead of
  // confounded by two independent generations picking from two different candidate slates.
  const compareJudges = debug && url.searchParams.get("compare") === "1";

  // Debug-only override so A/B tooling can flip judge mode per request without redeploying.
  const judgeModeOverride = debug ? url.searchParams.get("judge") ?? undefined : undefined;
  const judgeMode = resolveJudgeMode(judgeModeOverride ?? env.JUDGE_MODE);

  // ── Parse body ──────────────────────────────────────────────────────────────
  let topic: string;
  let variant: number;
  try {
    const body = await request.json() as { topic?: unknown; variant?: unknown };
    topic = typeof body.topic === "string" ? body.topic : "";
    variant = typeof body.variant === "number" && Number.isInteger(body.variant) && body.variant >= 0
      ? body.variant
      : 0;
  } catch {
    return err("Invalid request body.", "INPUT_INVALID", 400);
  }

  // ── 1. Input gate ────────────────────────────────────────────────────────────
  const validation = validateInput(topic);
  if (!validation.valid) {
    return err(validation.reason ?? "Invalid topic.", "INPUT_INVALID", 400);
  }

  // ── 2. Cache check FIRST — a cache hit costs zero KV writes and no LLM call.
  // This is the core cost control, so it must run before rate limiting touches KV.
  if (!debug) {
    const cachedBars = await getCached(env.KV, topic);
    if (cachedBars) {
      if (variant < cachedBars.length) {
        return json<GenerateResponse>({
          bar: cachedBars[variant],
          cached: true,
          fallback: false,
          variantIndex: variant,
          variants: cachedBars.length,
        });
      }
      // Reroll policy (v1): cache-only. A requested variant beyond what's stored never
      // triggers a regenerate — that would either burn a paid call the user thinks is free,
      // or hand back a duplicate bar mislabeled under a "new" index. Tell the truth instead:
      // no LLM call, no rate-limit write, and the client is told there's nothing more to show.
      return json<GenerateResponse>({
        bar: cachedBars[cachedBars.length - 1],
        cached: true,
        fallback: false,
        variantIndex: cachedBars.length - 1,
        variants: cachedBars.length,
        noMoreVariants: true,
      });
    }
  }

  // ── 3. Per-IP rate limit — only reached on a genuine miss (first generation for this topic) ──
  const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "unknown";
  const rateCheck = await checkRateLimit(ip, env.KV);
  if (!rateCheck.allowed) {
    return err(rateCheck.reason ?? "Rate limited.", "RATE_LIMITED", 429);
  }

  // ── 4. Daily spend ceiling ───────────────────────────────────────────────────
  const ceiling = parseInt(env.DAILY_LLM_CEILING ?? "1000", 10);
  const currentCount = await getCurrentCount(env.KV);

  logCeilingWarning(currentCount, ceiling);

  if (currentCount >= ceiling) {
    logCeilingHit(currentCount, ceiling, topic);
    return json<GenerateResponse>(
      { bar: getFallback(), cached: false, fallback: true, variantIndex: 0, variants: 1 },
      200
    );
  }

  // ── 5. Generate candidates + self-rank (single LLM call) ────────────────────
  const llm = getProvider(env);
  const fewShot = sampleFewShot(10);

  let candidates: string[];
  let selfWinnerIndex = 0;
  let selfReason: string | undefined;
  try {
    const result = await llm.generate(topic, fewShot);
    candidates = result.candidates;
    selfWinnerIndex = result.winnerIndex;
    selfReason = result.reason;
  } catch (e) {
    console.error("[BAR_GENERATOR][LLM_ERROR] generate failed:", e);
    // Always 422 (not 500) — a bad topic / model refuse is a client-visible generation
    // miss, not an infrastructure outage. Debug still gets the detail string for tooling.
    if (debug) return json({ error: "generate failed", detail: String(e) }, 422);
    return err("That topic didn't work — try a different one.", "GENERATION_FAILED", 422);
  }

  // ── 6. Increment spend counter (after call succeeds) ─────────────────────────
  await incrementCallCount(env.KV);

  // ── 7. Hard filter (safety + dedupe) and length/safety backstop — applied to every
  // survivor, not just the eventual winner, since all of them get cached as variants ──
  const survivors = hardFilter(candidates).filter(validateOutput);

  if (!survivors.length) {
    console.warn(`[BAR_GENERATOR][FILTER] All candidates filtered for topic="${topic}"`);
    if (debug) return json({ topic, allCandidates: candidates, survivors: [], filteredOut: candidates }, 200);
    return err("That topic didn't work — try a different one.", "GENERATION_FAILED", 422);
  }

  // ── 8. Judge: pick the best survivor ─────────────────────────────────────────
  const selfWinnerInSurvivors = mapWinnerToSurvivors(candidates, selfWinnerIndex, survivors);
  let winnerInSurvivors = selfWinnerInSurvivors;
  let winnerReason = selfReason;

  let separateResult: JudgeResult | undefined;
  const needsSeparateJudge = (judgeMode === "separate" || compareJudges) && survivors.length > 1;
  if (needsSeparateJudge) {
    try {
      separateResult = await llm.judge(topic, survivors);
      await incrementCallCount(env.KV);
    } catch (e) {
      console.error("[BAR_GENERATOR][JUDGE_ERROR] separate judge failed, falling back to self-rank:", e);
    }
  }
  if (judgeMode === "separate" && separateResult) {
    winnerInSurvivors = Math.max(0, Math.min(separateResult.bestIndex, survivors.length - 1));
    winnerReason = separateResult.reason;
  }

  const winner = survivors[winnerInSurvivors] ?? survivors[0];
  if (!winner) {
    return err("That topic didn't work — try a different one.", "GENERATION_FAILED", 422);
  }

  // ── Debug: return the full slate (+ both judge picks if compareJudges) without caching ──
  if (debug) {
    return json({
      topic,
      judgeMode,
      winnerIndex: winnerInSurvivors,
      winner,
      judgeReason: winnerReason,
      allCandidates: candidates,
      survivors,
      filteredOut: candidates.filter((c) => !survivors.includes(c)),
      ...(compareJudges
        ? {
            selfPick: { index: selfWinnerInSurvivors, reason: selfReason },
            separatePick: separateResult
              ? { index: separateResult.bestIndex, reason: separateResult.reason }
              : null,
          }
        : {}),
    });
  }

  // ── 9. Cache (winner first, remaining survivors as extra variants) and return ──
  const merged = [winner, ...survivors.filter((_, i) => i !== winnerInSurvivors)].slice(0, MAX_VARIANTS);
  await setCached(env.KV, topic, merged);

  const returnIndex = Math.min(variant, merged.length - 1);
  return json<GenerateResponse>({
    bar: merged[returnIndex],
    cached: false,
    fallback: false,
    variantIndex: returnIndex,
    variants: merged.length,
  });
}
