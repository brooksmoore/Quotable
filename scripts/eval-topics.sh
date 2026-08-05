#!/usr/bin/env bash
# Prints the winning bar for a fixed 25-topic eval set so Brooks can score quality by eye
# before launch. This does NOT invent an LLM-as-judge quality score — self-rank or a
# separate judge picking its own favorite is not proof of quality, only a candidate
# selection mechanism. A human (Brooks) reading the output is the actual quality gate.
#
# Score each line 1-5 on tone (effortlessly cool, not corny) and 1-5 on relevance
# (obviously about THIS topic, not generic). Median tone should be >= 3.5 before a
# public launch post — see CLAUDE.md definition of done.
#
# Requires: wrangler dev running locally (npm run dev), DEBUG_KEY set to match .dev.vars,
# python3. Debug mode bypasses cache, so each topic is a rate-limit + LLM hit — we pace
# requests (~7s) to stay under the Worker's 10/min per-IP limit.
#
# Usage:
#   set -a && source .dev.vars && set +a
#   npm run eval-topics
#   # or: BASE_URL=https://your-worker.workers.dev npm run eval-topics
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8787}"
DEBUG_KEY="${DEBUG_KEY:?Set DEBUG_KEY to match the DEBUG_KEY in your .dev.vars}"
# Seconds between topics (rate limit is 10/min; leave headroom for retries)
SLEEP_SECS="${SLEEP_SECS:-7}"

python3 - "$BASE_URL" "$DEBUG_KEY" "$SLEEP_SECS" <<'PY'
import json, sys, time, urllib.error, urllib.request

base, key, sleep_secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
topics = [
    # Launch chips — must be strong
    "EBITDA", "my ex", "jet lag", "a 401k", "Monday",
    # Finance / business jargon
    "venture capital", "a performance review", "student loans", "a non-compete",
    # Everyday
    "a group chat", "a parking ticket", "the group chat's read receipts",
    "airport security", "a Wordle streak", "a dating app",
    # Abstract
    "burnout", "imposter syndrome", "nostalgia", "closure",
    # Person names
    "Austin Reaves", "Caitlin Clark", "Elon Musk",
    # Edge
    "a", "my landlord", "the group project", "a 3am thought",
]

print(f"Eval run: {len(topics)} topics against {base}")
print("Score each 1-5 on tone (cool, not corny) and 1-5 on relevance (specific to the topic).")
print(f"Pacing: {sleep_secs}s between calls (debug bypasses cache → hits rate limit).\n")

for i, topic in enumerate(topics):
    req = urllib.request.Request(
        f"{base}/api/generate?debug=1",
        data=json.dumps({"topic": topic}).encode(),
        headers={"Content-Type": "application/json", "x-debug-key": key},
        method="POST",
    )
    print(f"── {topic}")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode())
        if data.get("error") and not data.get("winner"):
            print(f"   ERROR: {data.get('error') or data.get('detail') or data}")
        else:
            winner = (data.get("winner") or "").replace("\n", " / ")
            print(f"   {winner}")
            print("   tone: __/5   relevance: __/5")
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")[:300]
        print(f"   ERROR: HTTP {e.code} {body}")
    except Exception as e:
        print(f"   ERROR: {e}")
    print()
    if i < len(topics) - 1:
        time.sleep(sleep_secs)

print("Done. Fill in the blanks (see LAUNCH.md §D for pass/fail thresholds).")
PY
