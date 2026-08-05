# Bar Bank — 40 Original, Technique-Tagged Bars

*Every bar below is **original**, written for this project. Sources (lyrics, the book *Titles Ruin Everything*, fan threads) were studied only to learn voice and technique — nothing copyrighted is reproduced. Use 8–12 of these per LLM call, sampled randomly, so the prompt stays cheap and output stays fresh.*

**Techniques:** `homophone` · `buried-ref` · `pivot` · `repetition` · `flip` · `aphorism` · `paradox` (book-style caption couplet)

---

## Wordplay couplets (techniques 1–5)

**EBITDA** — `buried-ref` / `pivot`
> They love me 'fore the write-offs, that's the realest love I get /
> Everybody count the profit, nobody count the debt.

**coffee** — `homophone` (grounds/grounds)
> She left me for the mornings, said I run cold when I sit /
> Now I'm reading my own grounds, finding reasons we don't fit.

**taxes** — `pivot` (returns)
> They only love your numbers when the season say it's due /
> Chasing better returns than the ones I file to you.

**the gym** — `pivot` (reps)
> Counting reps in silence 'cause the mirror never lied /
> Building both at once — the body and the rep outside.

**rain** — `homophone` (reign/rain)
> They wished a drought on me the year I needed it the most /
> Now it's pouring on my city and they claim they built the coast.

**a breakup** — `repetition`
> Saw the old me, with the next me, with the me she think I became /
> Three versions in one room and none of 'em know my name.

**WiFi** — `pivot` (connection)
> Everybody want the password, nobody want the bill /
> Lost the realest connection chasing one that hold still.

**a group chat** — `flip`
> They type the loudest in the thread they think I'll never read /
> Trigger thumbs, no trigger plans — all caption, never deed.

**the stock market** — `pivot` (interest)
> They only show me interest when the numbers running green /
> I been holding through the red on everything they ain't seen.

**email** — `homophone` (sent/scent)
> Drafted what I felt, then I left it in the gray /
> Some things you keep unsent so they never get away.

**a diet** — `pivot` (cut/light)
> Cutting weight and cutting people in the very same week /
> Lighter on the scale and lighter on the company I keep.

**Monday** — `flip`
> Everybody dread the start like the week owe 'em a thing /
> I treat it like a verse — first bar set the tone I bring.

**a dentist** — `pivot` (cavity/truth)
> Smile so clean they never check the ache I keep behind /
> Every cavity I got is one they'll never find.

**the airport** — `pivot` (terminal/gate)
> Living out the terminal, every gate a different me /
> They boarding all my versions, none of 'em fly free.

**chess** — `pivot` (moves/check)
> They move me 'round the board like the king ain't got a plan /
> Every check they call, I'm two reasons ahead of the man.

**a thermostat** — `pivot` (degrees/cold)
> They gave me a few degrees then act surprised I run it up /
> Same ones called me cold can't handle when it heat enough.

**recycling** — `flip`
> They throw away the realest then go shopping for it new /
> Funny how the thing you tossed come back in style on you.

**a parking ticket** — `pivot` (fine/fine)
> Sittin' on a fine for stayin' somewhere I ain't 'posed to be /
> Said I'm fine, said I'm fine — both cost a piece of me.

**the gym mirror** — `repetition`
> Met the old me, fought the old me, then I shook the old me's hand /
> Every rep a conversation only the reflection understand.

**a password reset** — `flip`
> They locked me out the life I built then asked me who I am /
> Reset the whole thing twice — still the realest in the program.

---

## Caption aphorisms (book-style — `paradox` / `aphorism`)

*These are the pure Instagram-caption mode: short, paradoxical, screenshot-bait. Many work topic-agnostic, which makes them great fallbacks.*

**ambition** — `paradox`
> Some days I got it all figured out /
> Most days I never learn.

**loyalty** — `paradox`
> You can bring all your baggage home to me /
> Just don't unpack the parts you lied about.

**success** — `aphorism`
> They clap the loudest at the version of me /
> they swore would never make it.

**closure** — `paradox`
> I'll let you talk first /
> but don't let me go second.

**time** — `aphorism`
> Too soon or too late /
> either way the moment already chose.

**regret** — `paradox`
> I live for the moves I can't take back /
> and lose sleep over the ones I never made.

**ego** — `aphorism`
> You're nothing to write home about /
> but I'll mention you in the verse.

**growth** — `paradox`
> I forgive everybody /
> the same week I stop answering.

**money** — `aphorism`
> Charged it all to the game /
> and still paid the bill myself.

**solitude** — `paradox`
> The quiet got too loud /
> so I made it the album.

**trust** — `aphorism`
> Everybody got the password /
> nobody got the key.

**hometown** — `paradox`
> They only call it home /
> after they see what I built leaving it.

**fame** — `aphorism`
> I'm the soundtrack /
> for lives that go on without me.

**patience** — `paradox`
> Dead serious /
> till the joke pays off.

**doubt** — `aphorism`
> I can't read the signs, hun /
> I left my glasses where I left my faith.

**reputation** — `paradox`
> You love to get pretty for people /
> who don't know the truth about you.

**winning** — `aphorism`
> How many acres does it take /
> to prove a point to people who rent?

**self-worth** — `paradox`
> Something other than me /
> finally had to give.

**legacy** — `aphorism`
> They'll quote me wrong for years /
> and still get the feeling right.

**moving on** — `paradox`
> Why me, why now —
> I stopped asking and started arriving.

---

## How to use this bank in the build

- Store as a JSON array: `{ "topic": "...", "technique": "...", "bar": "line1\nline2" }`.
- Per LLM call, sample 8–12 across a mix of techniques (always include 1–2 `paradox`/`aphorism` so the model keeps the caption instinct).
- These also serve as your **house fallback bars** — if generation fails moderation, serve a topic-agnostic aphorism so the user always gets something clean.
- Keep adding: tag every new one by technique, retire any that the model starts echoing too closely.
