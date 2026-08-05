import type { BarEntry } from "./types.js";
import barsData from "../data/bars.json";
import fallbacksData from "../data/fallbacks.json";

const bars = barsData as BarEntry[];
const fallbacks = fallbacksData as string[];

/** Returns n bars sampled without replacement, always including at least 1 paradox/aphorism */
export function sampleFewShot(n: number): BarEntry[] {
  const aphorisms = bars.filter((b) =>
    b.technique.includes("aphorism") || b.technique.includes("paradox")
  );
  const wordplay = bars.filter((b) =>
    !b.technique.includes("aphorism") && !b.technique.includes("paradox")
  );

  const shuffled = (arr: BarEntry[]) => [...arr].sort(() => Math.random() - 0.5);

  const aphorismPick = shuffled(aphorisms).slice(0, Math.min(2, n));
  const remaining = n - aphorismPick.length;
  const wordplayPick = shuffled(wordplay).slice(0, remaining);

  return shuffled([...aphorismPick, ...wordplayPick]);
}

/** Returns a random topic-agnostic fallback bar */
export function getFallback(): string {
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

/** Returns all bar topics (for near-dupe detection) */
export function getAllBars(): BarEntry[] {
  return bars;
}
