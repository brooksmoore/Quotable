import type { Env } from "./types.js";
import { normalizeTopic, removeVariant } from "./cache.js";

const POOP_THRESHOLD = 5;
// 5 feedback submissions per IP per day is plenty for legitimate use
const FEEDBACK_DAILY_LIMIT = 5;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface Tally {
  poop: number;
  fire: number;
  bar: string;
  lastUpdated: number;
}

/** Short content fingerprint for a bar, used to key feedback per-variant instead of
 *  per-topic — a topic can have up to MAX_VARIANTS cached bars, each rated independently. */
async function hashBar(bar: string): Promise<string> {
  const data = new TextEncoder().encode(bar);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function handleFeedback(request: Request, env: Env): Promise<Response> {
  const ip = request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For") ?? "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const fbRateLimitKey = `fb_rl:${ip}:${day}`;
  const fbCount = parseInt((await env.KV.get(fbRateLimitKey)) ?? "0", 10);
  if (fbCount >= FEEDBACK_DAILY_LIMIT) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }

  let body: { topic?: unknown; bar?: unknown; rating?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid body" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }

  const topic  = typeof body.topic  === "string" ? body.topic.trim()  : "";
  const bar    = typeof body.bar    === "string" ? body.bar.trim()    : "";
  const rating = body.rating === "poop" || body.rating === "fire" ? body.rating : null;

  if (!topic || !bar || !rating) {
    return new Response(JSON.stringify({ error: "Missing fields" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }

  const barHash  = await hashBar(bar);
  const key      = `fb_tally:${normalizeTopic(topic)}:${barHash}`;
  const existing = await env.KV.get<Tally>(key, "json");
  const tally: Tally = existing ?? { poop: 0, fire: 0, bar, lastUpdated: 0 };

  tally[rating]++;
  tally.bar         = bar;
  tally.lastUpdated = Date.now();

  await env.KV.put(key, JSON.stringify(tally), { expirationTtl: 60 * 60 * 24 * 90 });
  await env.KV.put(fbRateLimitKey, String(fbCount + 1), { expirationTtl: 60 * 60 * 24 });

  // Remove just this bar from the topic's variant cache when it accumulates enough poop
  // votes — not the whole topic. Require poop to also outnumber fire so a bar with strong
  // mixed reception (e.g. 6 poop, 6 fire — divisive, not just bad) isn't discarded outright.
  if (rating === "poop" && tally.poop >= POOP_THRESHOLD && tally.poop > tally.fire) {
    await removeVariant(env.KV, topic, bar);
    console.log(`[FEEDBACK] Removed one variant for topic="${topic}" after ${tally.poop} poop votes`);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}
