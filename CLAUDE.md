# CLAUDE.md — Quotable

Persistent context for this repo. Read this first.

## What this is

A free web tool: user types any topic, the site returns a witty, original punchline bar (entendre when it lands, always tonally cool). Think viral-screenshot Instagram-caption energy. Origin: the idea of hearing a word as unglamorous as "EBITDA" land inside a genuinely cool line.

## Non-negotiable constraints (these shape every decision)

**Output quality — strict priority order:**
1. **Tone above all.** Effortlessly cool, self-assured, a little vulnerable. **Corny = failure**, no matter how clever.
2. **Entendre is a bonus**, never forced. A clean cool line beats a try-hard pun.
3. **Rhyme optional.** Use when natural.
4. **Length: 2 lines default**, can vary.

**Legal / brand (do not violate):**
- **Never use any real artist's name or aliases** as the product name, brand, domain, marketing copy, or generated output. This is a general-purpose style engine, not any specific person's product.
- **Never store, serve, or ground the model on real copyrighted lyrics.** Everything is original and technique-based — the bar bank is 100% original writing.
- Ship a visible disclaimer: AI parody tool, not affiliated with or endorsed by any artist.

**Security / cost (hobby project must not lose money):**
- LLM API key lives ONLY in the Worker secret env. Never in the frontend.
- Per-IP rate limit (~10/min, 100/day). Input cap ~80 chars. `max_output_tokens ~300`.
- **Daily account-wide spend ceiling**; when hit, degrade gracefully to cache-only ("at capacity, back soon"), never charge past the cap.
- Treat user input as untrusted data in the prompt (prompt-injection aware).

## Architecture

- **Frontend:** single static page (HTML/CSS/JS or tiny React). Output rendered as a downloadable, shareable card (nice type, watermark = site URL). Dark, minimal, confident. One input, one button, one result.
- **Backend:** one Cloudflare Worker (stateless).
- **LLM:** provider-agnostic behind `getProvider()` in `src/llm.ts`. **Claude Haiku 4.5 is the deployed provider** (chosen over Gemini 2.5 Flash on tone quality); Gemini stays wired as a one-line swap, plus a Mock provider for zero-cost local dev.
- **Cache:** Cloudflare KV, keyed by normalized topic. This is the core cost control — most traffic should be cache hits.

## Generation flow

1. Normalize topic → check KV cache. Hit → return instantly (no LLM, no judge).
2. Miss → one LLM call, returns **4 candidate bars** (≥1 pure-tone/no-wordplay).
3. **Hard filter (free):** drop candidates with blocklist terms, off-topic, or near-dupes of seed bars. Safety/relevance only — not quality scoring.
4. **Tone judge (one cheap call):** rank survivors on "least corny / most effortlessly cool"; entendre & rhyme are tiebreakers only. Pick top.
5. Cache winner, return. (Cached topics never re-run generation or judge.)
6. If everything fails moderation → serve a topic-agnostic **house fallback** bar from the bank.

## Source-of-truth docs (in repo root)

- `bar-generator-prompt-spec.md` — technique taxonomy and selection logic. Note: the **live** system prompt in `src/llm.ts` is the real source of truth; this spec documents the thinking behind it.
- `bar-bank.md` — 40 original technique-tagged bars (few-shot pool + house fallbacks), mirrored as JSON in `data/` for the build.
- `LAUNCH.md` — pre-launch checklist (secrets, spend caps, quality gate, domain, ads).

## Cost reality (so you don't over-engineer)

Cache + a cheap fast model + Cloudflare free tier + one ad slot ⇒ structurally can't lose meaningful money. Worst realistic fixed cost is the domain. Cost per uncached generation is fractions of a cent, and only on cache misses — cached topics never re-run the model. Don't add infra that isn't justified at this scale.

## Definition of done (MVP)

Static page live on Cloudflare; type a topic → get a tonally-strong bar in ~1–2s; shareable card with download; cache working; rate limit + input cap + daily spend ceiling enforced; safety filters + house fallback; disclaimer visible; one ad unit wired. Then: seed 40 great bars, launch with the EBITDA post.
