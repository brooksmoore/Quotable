import type { KVNamespace } from "@cloudflare/workers-types";

function utcDateString(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function spendKey(): string {
  return `spend:calls:${utcDateString()}`;
}

/** Increments the daily counter after a successful LLM call */
export async function incrementCallCount(kv: KVNamespace): Promise<number> {
  const key = spendKey();
  const current = parseInt((await kv.get(key)) ?? "0", 10);
  const next = current + 1;

  // TTL: remainder of today UTC + 1 hour buffer
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const secondsUntilMidnight = Math.floor((midnight.getTime() - now.getTime()) / 1000);

  await kv.put(key, String(next), { expirationTtl: secondsUntilMidnight + 3600 });
  return next;
}

export async function getCurrentCount(kv: KVNamespace): Promise<number> {
  return parseInt((await kv.get(spendKey())) ?? "0", 10);
}

/**
 * Logs a ceiling-hit event. Goes to Cloudflare Workers logs (visible via `wrangler tail`
 * and the Cloudflare dashboard). Set up a Logpush or email alert rule on this prefix to
 * get notified without polling.
 */
export function logCeilingHit(currentCount: number, ceiling: number, topic: string): void {
  console.error(
    `[BAR_GENERATOR][CEILING_HIT] Daily LLM ceiling reached. ` +
    `count=${currentCount} ceiling=${ceiling} date=${utcDateString()} ` +
    `topic="${topic}" — serving cache-only until midnight UTC.`
  );
}

/** Logs a near-ceiling warning at 80% so you can act before it's hit */
export function logCeilingWarning(currentCount: number, ceiling: number): void {
  if (currentCount === Math.floor(ceiling * 0.8)) {
    console.warn(
      `[BAR_GENERATOR][CEILING_WARNING] Daily LLM calls at 80% of ceiling. ` +
      `count=${currentCount} ceiling=${ceiling} date=${utcDateString()}`
    );
  }
}
