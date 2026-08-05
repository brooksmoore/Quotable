# Quotable

A free web tool: type any topic — `EBITDA`, `jet lag`, `my ex` — and get back a witty, original punchline bar you can screenshot and share.

Runs as a single Cloudflare Worker with a KV cache in front of the model, so most traffic never hits the LLM at all. All output is original and technique-based; the tool ships a visible AI-parody disclaimer and is not affiliated with or endorsed by any artist. See `CLAUDE.md` for the constraints that shape every decision here.

## Local development

### Prerequisites
- Node.js 18+
- A Cloudflare account (free tier is fine)

### First-time setup

```bash
npm install

# Log in to Cloudflare (opens browser)
npx wrangler login

# Create the KV namespace (run both commands, copy the IDs into wrangler.toml)
npx wrangler kv namespace create bar-generator
npx wrangler kv namespace create bar-generator --preview
```

Edit `wrangler.toml` and replace `PLACEHOLDER_KV_ID` and `PLACEHOLDER_KV_PREVIEW_ID` with the IDs from the commands above.

### Running locally (Phase A — mock LLM, no API key needed)

```bash
npx wrangler dev
```

This starts the Worker at `http://localhost:8787`. The mock LLM returns shaped-but-fake bars so you can validate the full pipeline without spending a cent.

**Test the pipeline:**

```bash
# Happy path
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA"}' | jq

# Expected: {"bar":"...","cached":false,"fallback":false,"variantIndex":0,"variants":<1-4>}

# Cache hit (run the same topic twice — second call returns cached:true)
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA"}' | jq

# Reroll (variant: 1) — free if a second variant was already generated and cached,
# otherwise returns noMoreVariants:true with no LLM call (v1 policy: cache-only reroll)
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"topic":"EBITDA","variant":1}' | jq

# Input too long (>80 chars)
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"topic":"this is a very long topic that definitely exceeds the eighty character limit right here yes"}' | jq

# Expected: {"error":"Keep it under 80 characters.","code":"INPUT_INVALID"}

# Empty topic
curl -s -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"topic":""}' | jq

# Health check (shows daily LLM call count vs ceiling)
curl -s http://localhost:8787/api/health | jq
```

### Adding your API key (Phase B — real LLM calls)

```bash
cp .env.example .dev.vars
# Edit .dev.vars and set ANTHROPIC_API_KEY=your_key_here (or GEMINI_API_KEY)
```

`.dev.vars` is gitignored. `wrangler dev` picks it up automatically. Provider selection in
`getProvider()` (`src/llm.ts`): Claude Haiku 4.5 if `ANTHROPIC_API_KEY` is set → Gemini 2.5
Flash if `GEMINI_API_KEY` is set → Mock provider if neither is set. **Production runs Claude
Haiku 4.5** — Gemini is wired up but not the deployed provider.

### Type-checking

```bash
npm run type-check
```

## Deploy

```bash
# Set secrets (never goes into wrangler.toml — these live only in the Worker's secret env)
npx wrangler secret put ANTHROPIC_API_KEY   # or GEMINI_API_KEY, see provider selection above
npx wrangler secret put DEBUG_KEY           # required header value to unlock ?debug=1

# Deploy
npm run deploy
```

## Monitoring the spend ceiling

Every time the daily LLM ceiling is hit, the Worker logs:

```
[BAR_GENERATOR][CEILING_HIT] Daily LLM ceiling reached. count=1000 ceiling=1000 ...
```

**To watch logs live:**
```bash
npx wrangler tail
```

**In the Cloudflare dashboard:** Workers & Pages → your worker → Logs. Set up an email alert under Notifications → Workers → Script Error if you want a push notification.

**To raise the ceiling without redeploying:**
```bash
# In Cloudflare dashboard: Workers → Settings → Variables → Edit DAILY_LLM_CEILING
# Or redeploy with the new value in wrangler.toml [vars]
```

At Claude Haiku 4.5 pricing, 1,000 calls ≈ $3.60/day worst case (no cache hits) — the ceiling is conservative for a cached product; raise it with a stated $ impact, not "just in case."

## Architecture

```
POST /api/generate  { topic, variant? }
  └── validateInput (length cap, blocklist, injection check)
  └── getCached (KV, keyed by normalized topic) — checked BEFORE rate limiting so a
      cache hit costs zero KV writes
      ├── HIT, variant < stored count → return that variant instantly, no LLM call
      ├── HIT, variant >= stored count → noMoreVariants: true, no LLM call, no regenerate
      │     (v1 reroll policy is cache-only — see src/index.ts handleGenerate)
      └── MISS (first request for this topic)
          └── checkRateLimit (10/min, 100/day per IP — KV)
          └── currentCount >= ceiling? → logCeilingHit + serve house fallback (variants: 1)
          └── llm.generate() — ONE call: 4 candidates + the model's own self-rank
          └── incrementCallCount (KV daily counter)
          └── hardFilter (blocklist, corn-phrase blocklist, near-dupe) + validateOutput
              (length/safety backstop) — applied to every survivor, not just the winner
          └── pick winner: self-rank by default, or a separate judge call if
              JUDGE_MODE=separate (counts as a second billable call)
          └── cache up to 4 survivors (winner first) as that topic's variant bank
          └── return { bar, variantIndex, variants, cached, fallback }

POST /api/feedback  { topic, bar, rating: "poop" | "fire" }
  └── tallied per topic + bar content hash (not per topic alone) — poop on one variant
      only removes that variant from the cache, never the whole topic's bank
```

Client contract: the server is the single source of truth for `variantIndex` / `variants` /
`fallback` / `noMoreVariants`. The frontend (`public/app.js`) never assumes a fixed variant
count — it shows "Run it back" only when the response says another variant exists.

## Phases

- [x] **A** — Worker + mock LLM (pipeline testable locally, zero API cost)
- [x] **B** — Real LLM calls (Claude Haiku 4.5 in production; Gemini 2.5 Flash wired as an alternate provider)
- [x] **C** — Frontend + shareable card (Canvas download, Web Share API, reroll)
- [x] **D** — Caching (multi-variant cache, cache-first request handling)
- [x] **E** — Rate limit + input cap + daily spend ceiling
- [x] **F** — Safety filters + house fallbacks
- [ ] **G** — Ad slot wired to a real AdSense unit (placeholder div exists in `public/index.html`; needs domain + AdSense approval first)

---

*Built end-to-end through AI orchestration — the same multi-model build process documented in the [case study](https://github.com/brooksmoore/ai-orchestration-case-study).*
