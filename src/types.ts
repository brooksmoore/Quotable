export interface Env {
  KV: KVNamespace;
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  /** Daily LLM call ceiling — set as wrangler var so it can be raised without a redeploy */
  DAILY_LLM_CEILING: string;
  ENVIRONMENT?: string;
  /** Secret required in the x-debug-key header to unlock ?debug=1 on /api/generate */
  DEBUG_KEY?: string;
  /** "self" (default, model self-ranks its own candidates) or "separate" (extra judge call) */
  JUDGE_MODE?: string;
}

export interface BarEntry {
  topic: string;
  technique: string;
  bar: string;
}

export type JudgeMode = "self" | "separate";

export interface GenerateResponse {
  bar: string;
  cached: boolean;
  fallback: boolean;
  /** 0-based index of `bar` within this topic's stored variants. Always 0 for fallback bars. */
  variantIndex: number;
  /** Total number of stored variants for this topic. Always 1 for fallback bars. */
  variants: number;
  /** True when the requested variant was beyond what's cached and, per the cache-only reroll
   *  policy, no new LLM call was made to fill it. `bar`/`variantIndex` reflect the last stored
   *  variant, unchanged — the client should not re-render and should hide the reroll control. */
  noMoreVariants?: boolean;
}

export interface ErrorResponse {
  error: string;
  code: "RATE_LIMITED" | "INPUT_INVALID" | "AT_CAPACITY" | "SERVER_ERROR" | "GENERATION_FAILED";
}
