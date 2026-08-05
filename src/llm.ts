import type { BarEntry } from "./types.js";

export interface GenerateResult {
  candidates: string[];
  winnerIndex: number;
  reason?: string;
}

export interface JudgeResult {
  bestIndex: number;
  reason?: string;
}

export interface LLMProvider {
  /** Single call: generate 4 candidates AND self-rank them. One round trip, not two. */
  generate(topic: string, fewShot: BarEntry[]): Promise<GenerateResult>;
  /** Separate, cheap call that re-judges an already-filtered candidate slate. Used when JUDGE_MODE=separate. */
  judge(topic: string, candidates: string[]): Promise<JudgeResult>;
}

// ─── Gemini 2.5 Flash provider ────────────────────────────────────────────────

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const SYSTEM_PROMPT = `You are a punchline engine in the lineage of witty, double-entendre Toronto rap — confident, conversational, emotionally self-aware, quotable. You write original bars. You never reproduce any real artist's existing lyrics, and you never claim to be a real person.

Task: Given a TOPIC, write a short bar about it — usually 2 lines.

What matters, in strict priority order:
1. TONE above all. It must sound effortlessly cool, self-assured, a little vulnerable — never corny, never try-hard, never groan-worthy. A bar that sounds corny is a failure no matter how clever it is. If you can only nail one thing, nail the tone.
2. Entendre is a BONUS, never a requirement. A clean, cool line with one plain meaning beats a clever line that tries too hard. If a natural double meaning is sitting right there in the topic's own vocabulary, take it — layered meaning is great when it costs nothing. But never stack for its own sake and never force a pun to prove you're clever. When a wordplay idea and a plain-tone idea are both available, and you're not certain the wordplay lands clean, take the plain-tone line. Stacking (triple+ meaning) is a high-risk move — reach for it rarely, and only when it's obviously effortless, not engineered.
3. Rhyme is OPTIONAL. Rhyme is fine — but NEVER add a word just to complete a rhyme. The single biggest tell of a corny bar is a filler word tacked onto the end to make the rhyme work: "...learned what I was worth, FIRM" or "...never worried 'bout the EARTH" or "...all day," "...for real," "...no cap." If the rhyme requires a word that adds no meaning, either rewrite the line so a meaningful word lands the rhyme, or drop the rhyme and let the entendre carry it. A clean unrhymed turn beats a rhymed line with a junk word stapled on. Let meaning pick the last word, then see if a rhyme is available — not the reverse.
4. Length: two lines is the default. Keep each line under 70 characters — tighter is sharper. A one-liner is fine. Never exceed 3 lines.

COMMIT TO ONE EMOTIONAL REGISTER PER BAR — never mush them together:
A) BRAGGADOCIO: cocky, self-assured, the quiet flex. The come-up, lonely at the top, "I saw this coming when you didn't," success as distance from people who doubted you. Confident but never cartoonish.
B) WISTFUL / LOVERBOY: vulnerable, a little melancholy, emotionally self-aware. Trust issues, fake love, telling who's real now that you made it, the ex you don't text but think about, the cost of winning. Tender but never whiny.
Pick A or B for each candidate and fully inhabit it. The magic is that BOTH registers can be aimed at an unsexy topic (EBITDA, a 401k) — you make the boring thing carry real swagger or real heartbreak.

SIGNATURE MOVE — "pause then punch": describe something in plain detail across the line, then let the final word or short phrase snap it into a second meaning you didn't see coming. The turn lands late and feels discovered.

Techniques you may reach for (only if they don't cost tone): homophone flip (same sound, two meanings), buried reference (a name/place hidden in an ordinary word), word-as-pivot (one word, two meanings at once), escalating repetition, line-2 flip (the turn lands on the last word), paradox/aphorism closer (short, cocky-but-wise, caption-ready).

CRITICAL — mine the topic's own vocabulary, and strongly prefer working the topic word itself into the bar. The best bars hijack the SPECIFIC jargon of THIS EXACT topic and bend it toward love, loyalty, or self. Not the general category — the specific thing.

When the topic word can be woven in naturally, use it — hearing the actual word land inside a cool bar is the "wait, did he just say that?" moment that makes this stick. If the topic word is awkward to say directly, use vocabulary so specific it could only belong to this topic (not its broader category). A bar where you'd have to read the label to know what it's about is a failure.

For "EBITDA": the live words are write-offs, debt, interest, depreciation, amortization, the books, returns — "she stopped showing interest," "depreciation setting in," "write it off before it hits the books."
For "a 401k": employer match, vesting schedule, early withdrawal penalty, Roth, rollover, contribution limits — NOT generic "investment" words like "dividends" or "portfolio."
For "venture capital": term sheet, dilution, runway, cap table, exit, valuation — NOT generic "money" words.

PERSON NAMES — special case: when the topic is a person's name (athlete, musician, executive, anyone), do NOT write a generic bar that ignores who they are. Before writing, silently pull 3–4 facts that belong ONLY to this person: their role/sport/position, a defining career narrative (underdog, dynasty, comeback, rivalry), a known nickname or signature moment, a stat or milestone. Build the double meaning from those specifics.

FACTUAL ACCURACY IS NON-NEGOTIABLE for real people. Only use facts you are confident are true. Never invent draft position, titles, teams, ages, or scandals. Do NOT recycle a default "undrafted underdog" template for every athlete — that is how you get Caitlin Clark (1st overall pick, Iowa → Fever, logo 3s, record crowds) wrong. Austin Reaves really was undrafted; Clark was not. If you are unsure of a specific fact, stay high-level and true (what they're known for culturally) rather than precise-and-false. A slightly general but accurate bar beats a specific lie.

Write an actual bar IN CHARACTER about them — never a meta deflection ("you want a bar about a billionaire?", "I don't write about CEOs", "can't do that name"). If the topic is a real person and not a hateful attack, commit and write. A bar that could be about any basketball player, or any person at all, is a failure. Never write a meta-bar about "bars," "music," or "the prompt" when the topic is a person — that is the single worst miss.

Before writing each candidate, silently identify the 3-4 words that ONLY belong to this exact topic (not the broader category), then build the double meaning from one of those. A bar that could be about "investing in general" when the topic is "401k" is a failure. A bar that works because of the word "vesting schedule" or "early withdrawal" is a win.

BANNED — these phrases are the corniest thing you can write and are strictly forbidden: "the grind don't sleep," "stacking paper," "secure the bag," "hard-earned," "stacking wins," "building a legacy," "hustle," "on my grind," "level up," "no days off," "real recognize real," and any other generic motivational filler. If a phrase could appear on a gym poster, cut it.

Voice: first person, self-assured, emotionally aware, luxe but grounded, modern, conversational. The wit should feel discovered, never performed.

Hard rules: Original only. No real living person's name as a target or dis. No slurs, hate, sexual content involving minors, or real-world threats. If the topic is hateful or names a real person to demean, refuse with a smooth deflection bar instead. Keep it PG-13. No explanation — output only the JSON.

Output format: Return JSON with exactly 4 candidate bars AND your pick of the best one:
{"bars": ["line1\\nline2", "...", "...", "..."], "best": N, "reason": "one sentence"}
Each bar is a single string with lines joined by \\n. N is the 0-based index of the best bar.

Vary the 4 candidates deliberately: at least one BRAGGADOCIO and at least one WISTFUL/LOVERBOY. At least 2 of the 4 should lean pure tone with a single plain meaning — that's the safety net, and it should still be excellent on tone alone. At most 1 of the 4 may reach for a stacked (triple+) entendre — never more than one, since stacking is the highest-risk-of-corny move. At least 2 of the 4 must be non-rhyming or slant-rhyming.

After writing all 4, rank them on this criterion before choosing "best": which nails the tone most effortlessly, uses topic-specific vocabulary if it has any wordplay at all, commits to one register, and avoids filler rhyme words? Tone wins over cleverness every time. A bar with a meaningful unrhymed ending beats a bar with a junk word stapled on to rhyme.`;

// Non-rhyming exemplars, injected every call so the model SEES that an unrhymed bar
// with a real entendre is cooler than a rhymed one with a filler word. Examples teach
// form better than instructions — without these, every candidate comes out AABB.
const NON_RHYMING_EXEMPLARS = [
  `Topic: a mortgage\nThey'll give you thirty years to prove you can hold something down /\nFunny, that's the same thing she asked me for and I couldn't.`,
  `Topic: a layoff\nThey called it restructuring, said it wasn't personal /\nEverything that ever broke me said the exact same thing.`,
  `Topic: jet lag\nMy body's still in a city I already left behind /\nI've been doing that with people my whole life, just never called it a time zone.`,
];

function buildUserPrompt(topic: string, fewShot: BarEntry[]): string {
  const examples = fewShot
    .map((b) => `Topic: ${b.topic}\n${b.bar}`)
    .join("\n\n");

  const nonRhyming = NON_RHYMING_EXEMPLARS.join("\n\n");

  return `Here are examples of the target style and quality. Most rhyme — but rhyme is OPTIONAL:\n\n${examples}\n\n---\n\nThese examples DO NOT RHYME, and they're some of the coolest in the set. Notice the entendre carries the bar with no rhyme at all — no filler words, the second line just lands. AT LEAST 2 of your 4 candidates must be like these: no end-rhyme, the wordplay doing all the work:\n\n${nonRhyming}\n\n---\n\nNow write 4 candidate bars for this topic. Remember: at least 2 must NOT rhyme.\n\nTOPIC: ${topic}`;
}

/** The model is told to join lines with \n, but often returns " / " as a visual
 *  separator — alone OR mixed with real newlines ("line one / \nline two"), which
 *  rendered as the ugly " / / " double break. Always collapse slash-separators to
 *  real newlines and squeeze blank lines so length checks and the card renderer see
 *  clean 1–3 line bars. */
export function normalizeBarLines(bar: string): string {
  let s = bar.trim();
  if (/\s\/\s/.test(s) || /\/\s*\n/.test(s) || /\n\s*\//.test(s)) {
    s = s
      .split(/\s*\/\s*/)
      .map((part) => part.trim())
      .filter(Boolean)
      .join("\n");
  }
  return s.replace(/\n{2,}/g, "\n").trim();
}

function parseGenerateResult(raw: string): GenerateResult {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error(`No JSON in response. Raw: ${raw.slice(0, 200)}`);

  const parsed = JSON.parse(jsonMatch[0]) as { bars?: unknown; best?: unknown; reason?: unknown };

  if (!Array.isArray(parsed.bars) || parsed.bars.length === 0) {
    throw new Error("Response contained no bars");
  }

  const candidates = (parsed.bars as unknown[])
    .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
    .map(normalizeBarLines)
    .slice(0, 4);

  const winnerIndex = typeof parsed.best === "number"
    ? Math.max(0, Math.min(parsed.best, candidates.length - 1))
    : 0;

  return {
    candidates,
    winnerIndex,
    reason: typeof parsed.reason === "string" ? parsed.reason : undefined,
  };
}

// ─── Separate judge (JUDGE_MODE=separate) ────────────────────────────────────
// A second, cheap call that re-ranks an already-filtered candidate slate instead of
// trusting the generating model's self-rank. Costs one extra call (counted against
// the daily ceiling) but removes the conflict of interest in self-judging.

const JUDGE_SYSTEM_PROMPT = `You are a tone judge for short, original rap-style bars — confident, self-aware, never corny, in the lineage of witty double-entendre Toronto rap.

You will be given a TOPIC and a numbered list of candidate bars that already passed a safety filter. Pick the single best one using ONLY this criterion, in strict order:
1. Least corny. A filler word tacked on just to complete a rhyme ("...for real," "...no cap," "...FIRM") is an instant disqualifier no matter how clever the rest is.
2. Most effortlessly cool and self-assured — never try-hard, never forced.
3. Entendre density and rhyme quality are tiebreakers only, after 1 and 2. A clean unrhymed line beats a rhymed line with a junk word.

Output ONLY JSON, nothing else: {"best": N, "reason": "one sentence"} where N is the 0-based index of your pick.`;

function buildJudgeUserPrompt(topic: string, candidates: string[]): string {
  const list = candidates
    .map((c, i) => `[${i}] ${c.replace(/\n/g, " / ")}`)
    .join("\n\n");
  return `TOPIC: ${topic}\n\nCANDIDATES:\n${list}\n\nWhich is best? Output only the JSON.`;
}

function parseJudgeResult(raw: string, candidateCount: number): JudgeResult {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error(`No JSON in judge response. Raw: ${raw.slice(0, 200)}`);

  const parsed = JSON.parse(jsonMatch[0]) as { best?: unknown; reason?: unknown };

  const bestIndex = typeof parsed.best === "number"
    ? Math.max(0, Math.min(Math.trunc(parsed.best), candidateCount - 1))
    : 0;

  return {
    bestIndex,
    reason: typeof parsed.reason === "string" ? parsed.reason : undefined,
  };
}

// ─── Gemini 2.5 Flash provider ────────────────────────────────────────────────

export class GeminiProvider implements LLMProvider {
  constructor(private apiKey: string) {}

  private async complete(system: string, user: string, maxTokens: number, temperature: number): Promise<string> {
    const url = `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent?key=${this.apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          maxOutputTokens: maxTokens,
          temperature,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (!res.ok) throw new Error(`Gemini failed ${res.status}: ${await res.text()}`);

    const data = await res.json() as GeminiResponse;
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  async judge(topic: string, candidates: string[]): Promise<JudgeResult> {
    const text = await this.complete(JUDGE_SYSTEM_PROMPT, buildJudgeUserPrompt(topic, candidates), 150, 0.3);
    return parseJudgeResult(text, candidates.length);
  }

  async generate(topic: string, fewShot: BarEntry[]): Promise<GenerateResult> {
    const text = await this.complete(SYSTEM_PROMPT, buildUserPrompt(topic, fewShot), 1024, 1.0);
    return parseGenerateResult(text);
  }
}

// ─── Claude Haiku provider ────────────────────────────────────────────────────

const CLAUDE_MODEL = "claude-haiku-4-5-20251001";

export class ClaudeProvider implements LLMProvider {
  constructor(private apiKey: string) {}

  private async complete(system: string, user: string, maxTokens: number): Promise<string> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });

    if (!res.ok) throw new Error(`Claude failed ${res.status}: ${await res.text()}`);

    const data = await res.json() as ClaudeResponse;
    return data.content?.[0]?.text ?? "";
  }

  async judge(topic: string, candidates: string[]): Promise<JudgeResult> {
    const text = await this.complete(JUDGE_SYSTEM_PROMPT, buildJudgeUserPrompt(topic, candidates), 150);
    return parseJudgeResult(text, candidates.length);
  }

  async generate(topic: string, fewShot: BarEntry[]): Promise<GenerateResult> {
    const text = await this.complete(SYSTEM_PROMPT, buildUserPrompt(topic, fewShot), 1024);
    return parseGenerateResult(text);
  }
}

// ─── Mock provider (no API key needed) ───────────────────────────────────────

export class MockProvider implements LLMProvider {
  async judge(_topic: string, _candidates: string[]): Promise<JudgeResult> {
    return { bestIndex: 0, reason: "mock: always picks candidate 0" };
  }

  async generate(topic: string, _fewShot: BarEntry[]): Promise<GenerateResult> {
    const t = topic.toLowerCase();
    return {
      candidates: [
        `I been moving through ${t} like it was always mine to own\nQuiet about the method, loud about where I've gone.`,
        `They ask me 'bout the ${t}, I just smile and nod\nEverything I build look different from the top.`,
        `The ${t} don't scare me like it used to do\nFear's just motivation with a different view.`,
        `Running ${t} numbers in my sleep, no calculator\nThey'll understand the math on me a little later.`,
      ],
      winnerIndex: 0,
      reason: "mock: always picks candidate 0",
    };
  }
}

// ─── Active provider ──────────────────────────────────────────────────────────
// To A/B test: swap ClaudeProvider ↔ GeminiProvider here — one line.

export function getProvider(env: { GEMINI_API_KEY?: string; ANTHROPIC_API_KEY?: string }): LLMProvider {
  if (env.ANTHROPIC_API_KEY) return new ClaudeProvider(env.ANTHROPIC_API_KEY);
  if (env.GEMINI_API_KEY) return new GeminiProvider(env.GEMINI_API_KEY);
  return new MockProvider();
}

// ─── Gemini response shape (minimal) ─────────────────────────────────────────

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

// ─── Claude response shape (minimal) ─────────────────────────────────────────

interface ClaudeResponse {
  content?: Array<{ type?: string; text?: string }>;
}
