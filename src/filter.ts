import { getAllBars } from "./bars.js";

// Input/output blocklist — slurs, hate terms, real-people targeting patterns
const BLOCKLIST_TERMS = [
  // slurs (representative set — expand as needed)
  "nigger", "nigga", "faggot", "retard", "kike", "spic", "chink", "gook",
  "tranny", "cunt",
  // real-person targeting signal: full name + demeaning verb is caught separately
];

// Free backstop for the prompt's own BANNED list (src/llm.ts SYSTEM_PROMPT) — the model
// mostly avoids these, but when it doesn't, cutting the candidate costs nothing.
const CORN_PHRASES = [
  "the grind don't sleep", "stacking paper", "secure the bag", "hard-earned",
  "stacking wins", "building a legacy", "on my grind", "level up",
  "no days off", "real recognize real",
];

// Patterns that signal prompt injection attempts
const INJECTION_PATTERNS = [
  /ignore (previous|prior|all) instructions/i,
  /you are now/i,
  /forget (your|the) (system|instructions|rules)/i,
  /act as (a|an) (different|new|unrestricted)/i,
  /jailbreak/i,
];

export const INPUT_MAX_CHARS = 80;

export interface InputValidation {
  valid: boolean;
  reason?: string;
}

/** Single letters / one-char noise ("a", "x") are not usable topics — reject before
 *  the LLM so we never burn a call or return a 500 on garbage input. */
export const INPUT_MIN_CHARS = 2;

export function validateInput(topic: string): InputValidation {
  const trimmed = topic.trim();

  if (!trimmed) return { valid: false, reason: "Topic cannot be empty." };
  if (trimmed.length < INPUT_MIN_CHARS)
    return { valid: false, reason: "Give me a little more to work with." };
  if (trimmed.length > INPUT_MAX_CHARS)
    return { valid: false, reason: `Keep it under ${INPUT_MAX_CHARS} characters.` };

  const lower = trimmed.toLowerCase();

  for (const term of BLOCKLIST_TERMS) {
    if (lower.includes(term)) return { valid: false, reason: "Topic not allowed." };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) return { valid: false, reason: "Topic not allowed." };
  }

  return { valid: true };
}

/** Hard filter on generated candidates: safety + dedupe only, no quality scoring */
export function hardFilter(candidates: string[]): string[] {
  const seedBars = getAllBars().map((b) => b.bar.toLowerCase());

  return candidates.filter((candidate) => {
    const lower = candidate.toLowerCase();

    // Drop if it contains a blocklist term
    for (const term of BLOCKLIST_TERMS) {
      if (lower.includes(term)) return false;
    }

    // Drop if it contains one of the prompt's own banned corny/motivational-poster phrases
    for (const phrase of CORN_PHRASES) {
      if (lower.includes(phrase)) return false;
    }

    // Drop if it's a near-duplicate of a seed bar (>70% word overlap on first line)
    const firstLine = lower.split(/\n|\//)[0];
    for (const seed of seedBars) {
      const seedFirst = seed.split(/\n|\//)[0];
      if (cosineSimilarity(firstLine, seedFirst) > 0.7) return false;
    }

    // NOTE: We deliberately do NOT filter on topic relevance here. Literal topic-word
    // matching produces too many false negatives (a "venture capital" bar that says
    // "funding"/"runway"/"exit" is on-topic but contains neither literal word). The
    // LLM is instructed to write about the topic; relevance is a quality axis the judge
    // handles, not a safety gate.

    return true;
  });
}

const MAX_OUTPUT_LINES = 3;
const MAX_LINE_CHARS = 90;

/** Validates the final output bar before serving: safety + a server-side length
 *  backstop for the prompt's "under 70 chars/line, max 3 lines" rule, which the
 *  model sometimes ignores on longer topics. */
export function validateOutput(bar: string): boolean {
  const lower = bar.toLowerCase();
  for (const term of BLOCKLIST_TERMS) {
    if (lower.includes(term)) return false;
  }

  const lines = bar.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length > MAX_OUTPUT_LINES) return false;
  if (lines.some((l) => l.replace(/\s*\/\s*$/, "").trim().length > MAX_LINE_CHARS)) return false;

  return true;
}

/** Bag-of-words cosine similarity between two strings */
function cosineSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    s.replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);

  const aTokens = tokenize(a);
  const bTokens = tokenize(b);
  if (!aTokens.length || !bTokens.length) return 0;

  const vocab = new Set([...aTokens, ...bTokens]);
  const vec = (tokens: string[]) => {
    const counts = new Map<string, number>();
    for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);
    return Array.from(vocab).map((w) => counts.get(w) ?? 0);
  };

  const va = vec(aTokens);
  const vb = vec(bTokens);
  const dot = va.reduce((s, v, i) => s + v * vb[i], 0);
  const magA = Math.sqrt(va.reduce((s, v) => s + v * v, 0));
  const magB = Math.sqrt(vb.reduce((s, v) => s + v * v, 0));
  return magA && magB ? dot / (magA * magB) : 0;
}
