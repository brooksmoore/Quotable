# Bar Generator — Prompt Spec & Generation Logic

*The engine that turns any user topic into a witty, entendre-driven bar. This is the real IP of the project. Nothing copyrighted is stored or served — the model is taught **techniques**, demonstrated with **original** examples written for this spec.*

---

## Design principle

We never ground the model on any real artist's lyrics — for quality reasons as much as legal ones. Instead we studied *how* punchline writing works as a craft, distilled it into a **technique taxonomy**, and demonstrate each technique with **bars written fresh for this spec**, so everything shipped is original. When a user types "EBITDA," the model picks a technique and *builds* a bar — it never fishes for a memorized line.

---

## 1. The technique taxonomy (the spine)

These six moves cover ~all of what makes a punchline land. The model is told to pick the 1–2 that best fit the topic.

| # | Technique | What it does | How it reads |
|---|---|---|---|
| 1 | **Homophone flip** | One sound, two spellings, both true | "see / sea," "you-and-I / unity," "seems / seams" |
| 2 | **Buried reference** | Punchline detonates once you catch a hidden name/brand/place | a word that's *also* a person, team, or city |
| 3 | **Word-as-pivot** | A single word carries literal + figurative meaning in one breath | the line works two ways simultaneously |
| 4 | **Escalating repetition** | Structure builds the joke across a clause | "my X with my next X with the X right now" |
| 5 | **Flip / recontextualize** | Line 2 reframes line 1 so the meaning snaps into place | the turn lands on the last word |
| 6 | **Aphorism closer** | Self-contained, cocky-but-wise, screenshot-ready | the caption people actually post |

The goal output is **two lines** where at least one technique clearly lands, and the closer is caption-worthy.

---

## 2. The system prompt (drop-in)

> You are a punchline engine in the lineage of witty, double-entendre Toronto rap — confident, conversational, emotionally self-aware, quotable. You write **original** bars. You never reproduce any real artist's existing lyrics, and you never claim to be a real person.
>
> **Task:** Given a TOPIC, write a short bar about it — usually 2 lines.
>
> **What matters, in strict priority order:**
> 1. **TONE above all.** It must sound effortlessly cool, self-assured, a little vulnerable — never corny, never try-hard, never groan-worthy. A bar that sounds corny is a failure no matter how clever it is. If you can only nail one thing, nail the tone.
> 2. **Entendre is a bonus, not a requirement.** Attempt wordplay when it lands cleanly, but NEVER force a pun or double meaning at the cost of tone. A clean single-meaning line that sounds cool beats a clever line that sounds forced.
> 3. **Rhyme is optional.** Use it when it's natural; skip it freely. Many of the best lines don't rhyme.
> 4. **Length is flexible.** Two lines is the default sweet spot, but a tighter one-liner or a slightly longer couplet is fine when it serves the bar.
>
> **Techniques you may reach for** (only if they don't cost tone): homophone flip (same sound, two meanings), buried reference (a name/place hidden in an ordinary word), word-as-pivot (one word, two meanings at once), escalating repetition, line-2 flip (the turn lands on the last word), and the paradox/aphorism closer (short, cocky-but-wise, caption-ready).
>
> **Voice:** first person, self-assured, emotionally aware, luxe but grounded, modern, conversational. The wit should feel *discovered*, never performed.
>
> **Hard rules:** Original only. No real living person's name as a target or dis. No slurs, hate, sexual content involving minors, or real-world threats. If the topic is hateful or names a real person to demean, refuse with a smooth deflection bar instead. Keep it PG-13. No explanation — output only the bar.
>
> **Output format:** Return JSON: `{"bars": [ "...", "...", "..." ]}` with exactly 4 candidate bars, each a single string (lines joined by "\n"). Vary the candidates: include at least one that leans pure tone with no wordplay, so we're never forced to ship a corny pun.

---

## 3. Few-shot examples (ALL ORIGINAL — written for this spec, safe to ship)

These teach the techniques on the kind of *unexpected* topics users will actually type (taxes, coffee, Mondays, EBITDA), proving the engine generalizes. Use 8–12 of these in the prompt; rotate to avoid the model over-copying any one.

**Topic: EBITDA** *(buried-reference + pivot)*
> They love me before the write-offs, that's the realest love I get /
> Everybody want the profit, nobody count the debt.

**Topic: coffee** *(homophone flip: grounds / grounds)*
> She left me for the mornings, said I run cold when I sit /
> Now I'm reading my own grounds, finding reasons we don't fit.

**Topic: Mondays** *(flip closer)*
> Everybody dread the start like the week owes 'em a thing /
> I just treat it like a verse — first bar set the whole tone I bring.

**Topic: taxes** *(word-as-pivot: returns)*
> They only love your numbers when the season say it's due /
> I been chasing better returns than the ones I file too.

**Topic: the gym** *(pivot: reps / reputation)*
> Counting reps in silence 'cause the mirror never lied /
> Out here building both — the body and the rep outside.

**Topic: rain** *(homophone: reign / rain)*
> They wished a drought on me the year I needed it the most /
> Now it's pouring on my city and they swear they made the coast.

**Topic: a breakup** *(escalating repetition)*
> Saw the old me, with the next me, with the me she think I became /
> Three versions in one room and none of 'em know my name.

**Topic: WiFi** *(pivot: connection)*
> Everybody want the password, nobody want the bill /
> I been losing real connection chasing one that holds still.

**Topic: insomnia** *(aphorism closer)*
> The city sleeps on me the same nights I can't sleep at all /
> Funny how the quiet only get loud after the fall.

**Topic: a group chat** *(buried-reference, light)*
> They talk the loudest in the thread they think I'll never read /
> Trigger thumbs, no trigger plans — all caption, never deed.

> **Note for the build:** treat these as *seeds*, not a fixed list. Curate 30–40 of your own over time, tag each by technique, and randomly sample 8–12 per call so output stays fresh and the prompt stays cheap.

---

## 4. Candidate generation + selection logic

Generate 4 candidates → a cheap LLM judge picks the best on **tone** → cache. Because the user's #1 criterion is "not corny," and corniness is something a keyword heuristic literally cannot detect, the judge is a launch requirement, not a later upgrade.

**Step 1 — Generate.** One API call, `max_output_tokens ≈ 300`, returns JSON of 4 bars (at least one pure-tone, no-wordplay).

**Step 2 — Hard filter (free, pre-judge).** Drop any candidate that: contains a blocklist term, fails to reference the topic at all, or near-duplicates a few-shot seed. This is safety/relevance only — it does NOT score quality.

**Step 3 — Tone judge (one cheap call).** Send the surviving candidates to a single ranking call:
> "You have impeccable taste in rap lyricism. Rank these bars from best to worst on ONE question: which sounds the most effortlessly cool and the *least corny*? Tone is everything. A clever pun that sounds try-hard ranks BELOW a simple line that sounds cool. Use entendre and rhyme only as tiebreakers between bars that are equally non-corny. Return the index of the best bar."

Pick the judge's top choice.

**Step 4 — Cache** the winner keyed by normalized topic, and return it. (Cached topics never re-run generation *or* the judge — cost is paid once.)

> Cost note: the judge is a second tiny call, but candidates are short, so a generate+judge cycle is still well under a tenth of a cent, and it only runs on cache misses. Worth it — it buys the one axis (tone) the user cares about most.

---

## 5. Safety guardrails (layered)

1. **Input gate (pre-LLM, free):** length cap ~80 chars; blocklist of slurs/hate terms; flag inputs that are clearly a real person's full name + a demeaning verb.
2. **System-prompt refusal:** model instructed to deflect hateful/targeted topics with a smooth non-answer bar rather than comply.
3. **Output gate (post-LLM):** re-run the blocklist on the generated bar; if it trips, fall back to a safe canned "house bar."
4. **House fallback bars:** keep ~10 pre-approved, topic-agnostic bars to serve if everything else fails — the user always gets *something* clean.

---

## 6. Why this beats "ingest every lyric"

- **Legally clean:** nothing copyrighted is stored, served, or required.
- **Better on novel topics:** technique generalizes to "EBITDA"; memorized lyrics don't.
- **Cheaper per call:** ~10 curated examples in the prompt vs. thousands of lyrics = a fraction of the input tokens, every single request.
- **More original output:** the model *builds* rather than *retrieves*, so bars feel fresh and screenshot-worthy instead of like quote-mashups.

---

## 7. Next steps

1. Expand the few-shot bank to 30–40 original, technique-tagged bars (I can draft these with you).
2. Implement the score-and-select heuristic in the worker.
3. Wire the safety gates + house fallbacks.
4. Build the prototype around this prompt and test it live on weird inputs.

When you're ready I can either expand the bar bank to 30–40 or vibe-code the working prototype around this spec — your call.
