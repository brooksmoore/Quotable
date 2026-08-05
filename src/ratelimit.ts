import type { KVNamespace } from "@cloudflare/workers-types";

const LIMIT_PER_MIN = 10;
const LIMIT_PER_DAY = 100;

export interface RateLimitResult {
  allowed: boolean;
  reason?: string;
}

function utcDateString(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function utcMinuteString(): string {
  return new Date().toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
}

export async function checkRateLimit(ip: string, kv: KVNamespace): Promise<RateLimitResult> {
  const dayKey = `rl:day:${ip}:${utcDateString()}`;
  const minKey = `rl:min:${ip}:${utcMinuteString()}`;

  const [dayStr, minStr] = await Promise.all([kv.get(dayKey), kv.get(minKey)]);

  const dayCount = parseInt(dayStr ?? "0", 10);
  const minCount = parseInt(minStr ?? "0", 10);

  if (minCount >= LIMIT_PER_MIN) {
    return { allowed: false, reason: "Slow down — try again in a minute." };
  }
  if (dayCount >= LIMIT_PER_DAY) {
    return { allowed: false, reason: "Daily limit reached — check back tomorrow." };
  }

  // Increment both counters (fire-and-forget is fine; eventual consistency acceptable here)
  const dayRemaining = 86400 - (new Date().getUTCSeconds() + new Date().getUTCMinutes() * 60 + new Date().getUTCHours() * 3600);
  await Promise.all([
    kv.put(dayKey, String(dayCount + 1), { expirationTtl: Math.max(dayRemaining, 60) }),
    kv.put(minKey, String(minCount + 1), { expirationTtl: 60 }),
  ]);

  return { allowed: true };
}
