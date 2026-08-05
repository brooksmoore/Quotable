import type { KVNamespace } from "@cloudflare/workers-types";

const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const MAX_VARIANTS = 4;

export function normalizeTopic(topic: string): string {
  return topic
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, "") // strip punctuation
    .replace(/\s+/g, " ")   // collapse whitespace
    .slice(0, 80);
}

function cacheKey(topic: string): string {
  return `bar:${normalizeTopic(topic)}`;
}

/**
 * Returns the cached bars for a topic (winner first), or null if nothing is cached.
 * Pre-reroll cache entries stored a single raw string — those are transparently
 * upgraded to a 1-element array on read.
 */
export async function getCached(kv: KVNamespace, topic: string): Promise<string[] | null> {
  const raw = await kv.get(cacheKey(topic));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0 && parsed.every((b) => typeof b === "string")) {
      return parsed as string[];
    }
  } catch {
    // Not valid JSON — legacy entry from before the multi-variant cache format.
  }
  return [raw];
}

export async function setCached(kv: KVNamespace, topic: string, bars: string[]): Promise<void> {
  await kv.put(cacheKey(topic), JSON.stringify(bars.slice(0, MAX_VARIANTS)), { expirationTtl: CACHE_TTL_SECONDS });
}

/**
 * Removes a single bar from a topic's cached variants (used when that specific bar
 * accumulates enough poop votes). Leaves the other variants intact; only deletes the
 * whole cache entry if that was the last one — one bad variant should never wipe the
 * rest of the bank for that topic.
 */
export async function removeVariant(kv: KVNamespace, topic: string, bar: string): Promise<void> {
  const existing = await getCached(kv, topic);
  if (!existing) return;

  const remaining = existing.filter((b) => b !== bar);
  if (remaining.length === existing.length) return; // bar wasn't in the cache (already rerolled away, etc.)

  if (remaining.length === 0) {
    await kv.delete(cacheKey(topic));
  } else {
    await setCached(kv, topic, remaining);
  }
}
