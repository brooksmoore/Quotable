# Quotable — Launch checklist + quality rubric

Use this as the single pre-post checklist. Do not publicly promote until **section D (eval) passes**.

Live worker (today): `https://bar-generator.chmpgneptry.workers.dev`  
Target brand domain (when ready): `quotable.ai` (update OG URLs + card watermark if different)

---

## A. Money locks (do this before any public traffic)

### A1. Cloudflare Worker

```bash
cd ~/Desktop/bar-generator

# Confirm deploy is current
git status   # should be clean, main == origin/main
npm run deploy

# Live health (calls today vs ceiling)
curl -s https://bar-generator.chmpgneptry.workers.dev/api/health | jq
# Expect: status ok, ceiling 1000 (or your chosen number)
```

Confirm in dashboard:

- [ ] Worker → Settings → Variables: `DAILY_LLM_CEILING` set (default 1000 ≈ sub-dollar day on Flash/Haiku at this call size)
- [ ] Secrets present: LLM key (`ANTHROPIC_API_KEY` and/or `GEMINI_API_KEY`), `DEBUG_KEY`
- [ ] You know which provider wins: code prefers **Anthropic if that secret is set**, else Gemini

### A2. LLM provider account (required — Worker ceiling alone is not enough)

- [ ] **2FA** on Anthropic and/or Google AI account
- [ ] **Hard spend / budget alert** at the provider (e.g. monthly cap or email at $5 / $10)
- [ ] No API key in frontend, git, or screenshots
- [ ] Rotate key if it was ever pasted into chat or a public gist

**What Brooks must do:** only you can log into Anthropic/Google/Cloudflare and set 2FA + billing caps.

---

## B. Domain + share previews

### B1. Attach custom domain (Cloudflare)

1. Buy/point domain (e.g. `quotable.ai`) to Cloudflare.
2. Workers & Pages → bar-generator → Settings → Domains & Routes → add custom domain.
3. Wait for HTTPS active.

### B2. After domain is live — update absolute URLs

In `public/index.html`, replace both:

- `og:image`
- `twitter:image`

from  
`https://bar-generator.chmpgneptry.workers.dev/og-image.png`  
to  
`https://YOURDOMAIN/og-image.png`

Card watermark in HTML/canvas currently says `quotable.ai` — only keep that if the domain is real.

```bash
# After edit:
npm run deploy
curl -sI https://YOURDOMAIN/og-image.png | head -5
# Facebook/Twitter debugger: paste homepage URL and "scrape again"
```

**What Brooks must do:** domain registration + DNS (or confirm domain already in Cloudflare).

---

## C. Smoke test (5 minutes, browser + curl)

Base URL = workers.dev or custom domain.

```bash
BASE=https://bar-generator.chmpgneptry.workers.dev

# 1) Health
curl -s "$BASE/api/health" | jq

# 2) First generate (may miss cache — costs 1 LLM call)
curl -s -X POST "$BASE/api/generate" \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA","variant":0}' | jq

# 3) Same topic again — should be cached:true
curl -s -X POST "$BASE/api/generate" \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA","variant":0}' | jq
# Expect: cached true, variantIndex 0, variants >= 1

# 4) Reroll within stock
curl -s -X POST "$BASE/api/generate" \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA","variant":1}' | jq

# 5) Exhausted reroll — no new generation
curl -s -X POST "$BASE/api/generate" \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA","variant":99}' | jq
# Expect: noMoreVariants true, same last bar, cached true
```

Browser checklist:

- [ ] Chips work (EBITDA, my ex, jet lag, a 401k, Monday)
- [ ] “Run it back” appears only when more variants exist; hides at end
- [ ] Download PNG + Share work
- [ ] Poop/fire + undo work
- [ ] Footer disclaimer + Privacy link
- [ ] Mobile width ~375px looks OK
- [ ] OG image loads: `$BASE/og-image.png`

---

## D. Quality gate — `eval-topics` + rubric

**You are the judge.** The model cannot grade “not corny.”

### D1. Run eval (local preferred — uses your `.dev.vars`)

Terminal 1:

```bash
cd ~/Desktop/bar-generator
npm run dev
# wait until ready on http://localhost:8787
```

Terminal 2:

```bash
cd ~/Desktop/bar-generator
# Load DEBUG_KEY without printing it:
set -a && source .dev.vars && set +a
npm run eval-topics
# Optional: save a copy
# npm run eval-topics | tee eval-results-$(date +%Y%m%d).txt
```

Against production (costs real calls, bypasses cache via debug — **only if DEBUG_KEY secret is set in Cloudflare**):

```bash
set -a && source .dev.vars && set +a
BASE_URL=https://bar-generator.chmpgneptry.workers.dev npm run eval-topics
```

~25 debug generates ≈ 25 LLM calls. Fine for a launch day; don’t loop it.

### D2. Scoring rubric (print or copy into a notes app)

For **each** topic, score two axes **1–5 integers**:

#### Tone (cool, not corny)

| Score | Meaning |
|------:|---------|
| 5 | Effortlessly cool; would post under a photo without cringing |
| 4 | Strong; minor nit but not try-hard |
| 3 | Fine / mid — neither embarrassing nor special |
| 2 | Noticeably corny, try-hard, gym-poster, or meta about “bars” |
| 1 | Unusable / cringe / wrong voice |

**Instant 1–2 if:** filler rhyme ends (“for real,” “no cap,” “FIRM”), hustle-culture clichés, sounds like a LinkedIn quote, or a bar about being a rap bar.

#### Relevance (about THIS topic)

| Score | Meaning |
|------:|---------|
| 5 | Could only be about this topic (jargon or unmistakable pivot) |
| 4 | Clearly about it; specific without forcing the exact string |
| 3 | Sort of related / could fit a few topics |
| 2 | Generic caption with weak link |
| 1 | Off-topic or ignore-the-prompt |

**Person names (Austin Reaves, Caitlin Clark, Elon Musk):** score 1–2 if the bar could be any celebrity.

### D3. Pass / fail thresholds (launch post)

| Gate | Pass rule |
|------|-----------|
| **Median tone** (all topics) | **≥ 3.5** (with integer scores: at least half of rows ≥ 4, or median of sorted list ≥ 3.5) |
| **Chip topics** (EBITDA, my ex, jet lag, a 401k, Monday) | **Every chip ≥ 4 tone AND ≥ 4 relevance** — these are first-click demos |
| **Hard fails** | **Zero** tone-1 or relevance-1 on chip topics; ≤ 2 topics overall with tone ≤ 2 |
| **Person names** | At least 2 of 3 with relevance ≥ 3 |
| **Gut check** | Would you put the best chip card on your own IG? If no → fail |

If fail: do **not** post. Options: rerun once (temperature variance), tweak prompt/bank in a focused session, or seed only the good topics and avoid promoting weak ones.

### D4. Score sheet (fill blanks)

| # | Topic | Tone /5 | Rel /5 | Notes |
|---|--------|--------:|-------:|-------|
| 1 | EBITDA | | | **chip** |
| 2 | my ex | | | **chip** |
| 3 | jet lag | | | **chip** |
| 4 | a 401k | | | **chip** |
| 5 | Monday | | | **chip** |
| 6 | venture capital | | | |
| 7 | a performance review | | | |
| 8 | student loans | | | |
| 9 | a non-compete | | | |
| 10 | a group chat | | | |
| 11 | a parking ticket | | | |
| 12 | the group chat's read receipts | | | |
| 13 | airport security | | | |
| 14 | a Wordle streak | | | |
| 15 | a dating app | | | |
| 16 | burnout | | | |
| 17 | imposter syndrome | | | |
| 18 | nostalgia | | | |
| 19 | closure | | | |
| 20 | Austin Reaves | | | name |
| 21 | Caitlin Clark | | | name |
| 22 | Elon Musk | | | name |
| 23 | a *(rejected: min 2 chars → 400)* | — | — | edge |
| 24 | my landlord | | | |
| 25 | the group project | | | |
| 26 | a 3am thought | | | |

**Medians:** tone ____   relevance ____  
**Pass?** Y / N  
**Date scored:** ________

Quick median: sort the tone scores; middle value (if even count, average the two middle — for 26 topics, average 13th and 14th).

---

## E. Seed the production cache (after eval pass)

First visitors should hit **cached** lines you already liked.

```bash
BASE=https://bar-generator.chmpgneptry.workers.dev
# Or your custom domain

for t in "EBITDA" "my ex" "jet lag" "a 401k" "Monday"; do
  echo "=== $t ==="
  curl -s -X POST "$BASE/api/generate" \
    -H "Content-Type: application/json" \
    -d "{\"topic\":\"$t\",\"variant\":0}" | jq -c '{cached,variantIndex,variants,bar}'
done
```

Optional: also seed topics from your launch tweet / thread so those are free hits.

If a chip’s cached bar is mid, poop it enough times after deploy… better: generate locally with debug until you love a line, then (only if you add a path later) pin it — for now, regenerate by deleting KV key in dashboard or waiting for poop prune / TTL. Simplest: call generate until happy, note that first miss writes the bank.

**What Brooks must do:** open the site as a user and Download the best EBITDA (or launch) card for the post image.

---

## F. Ads (can ship without; revenue requires this)

- [ ] AdSense (or equivalent) account approved for the domain
- [ ] Replace placeholder in `public/index.html` (`ca-pub-XXXX`, `data-ad-slot`)
- [ ] Redeploy; confirm one unobtrusive unit doesn’t break mobile layout

**What Brooks must do:** AdSense signup + paste real IDs (or consciously launch ad-free).

---

## G. Soft launch → public post

### Soft (friends only)

- [ ] Send workers.dev or domain to 3–5 people
- [ ] `npx wrangler tail` while they click; watch errors / ceiling
- [ ] Confirm no embarrassing output on chips

### Public post checklist

- [ ] Eval passed (section D)
- [ ] Domain + OG image scrape OK (or accept workers.dev for soft launch)
- [ ] Provider 2FA + spend cap
- [ ] Cache seeded for chips
- [ ] Download a card PNG from the site for the post
- [ ] Caption idea: weird topic (EBITDA) + “type anything → quotable caption” + link
- [ ] **Do not** name any real artist in the product pitch; “AI caption tool / not affiliated…” is fine
- [ ] Disclaimer already on site footer

### After post (24h)

```bash
curl -s https://YOURBASE/api/health | jq
npx wrangler tail   # optional live logs
```

- [ ] llm_calls_today vs ceiling healthy
- [ ] No spike of GENERATION_FAILED / 500s
- [ ] Raise `DAILY_LLM_CEILING` only if you understand $ impact

---

## H. What only Brooks can provide / click

| Item | Why |
|------|-----|
| Anthropic / Gemini **2FA + billing cap** | Account security / hard money limit |
| Cloudflare **custom domain** attach | DNS ownership |
| Confirm **production secrets** set (`DEBUG_KEY`, LLM key) | Dashboard |
| **AdSense** IDs (optional) | Google account |
| **Human eval scores** | Tone cannot be automated |
| **Launch post** + card screenshot | Your brand voice |
| Decision: soft launch on workers.dev vs wait for domain | Product |

Nothing else is required from you for *code* to stay shippable — the app is deployed.

---

## I. Command cheat sheet

```bash
cd ~/Desktop/bar-generator

# Dev
npm run dev

# Eval (with .dev.vars loaded)
set -a && source .dev.vars && set +a
npm run eval-topics

# Optional judge A/B (same slate)
npm run compare-judges

# Typecheck + deploy
npm run type-check
npm run deploy

# Health
curl -s https://bar-generator.chmpgneptry.workers.dev/api/health | jq

# Logs
npx wrangler tail
```

---

## J. Residual risks (accept or fix later)

- First visit to a novel topic costs 1 LLM call; viral unique topics burn ceiling faster than cache-friendly memes
- Separate judge mode still ~2× on miss if ever enabled in prod
- Feedback needs 5 poops net of fires to drop one bar — slow learning loop
- OG hard-coded to workers.dev until you change it
- No unit tests — rely on smoke + eval
- Ceiling hit serves house lines (OK) — users may not notice “at capacity” if they ignore the card note
