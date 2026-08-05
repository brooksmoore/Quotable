#!/usr/bin/env bash
# Compares self-rank (the generating model picks its own best candidate) vs a separate
# judge call (re-ranks the SAME filtered candidate slate) across a fixed set of topics.
#
# This hits /api/generate?debug=1&compare=1, which generates ONCE per topic and then runs
# both judging styles on the identical survivor list — so any difference in the two picks
# is actually about judging quality, not about two independent generations drawing
# different candidates. (An earlier version of this script called generate twice per
# topic, once per mode, which confounded the comparison — don't go back to that.)
#
# Requires: wrangler dev running locally (npm run dev), DEBUG_KEY set to match .dev.vars,
# and jq installed.
#
# Usage:
#   DEBUG_KEY=your-local-debug-key ./scripts/compare-judge-modes.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8787}"
DEBUG_KEY="${DEBUG_KEY:?Set DEBUG_KEY to match the DEBUG_KEY in your .dev.vars}"

TOPICS=(
  "EBITDA"
  "a 401k"
  "venture capital"
  "a group chat"
  "jet lag"
  "a breakup"
  "Monday"
  "chess"
  "a parking ticket"
  "Austin Reaves"
)

echo "Comparing self-rank vs separate-judge (one generate, two ranks) across ${#TOPICS[@]} topics against ${BASE_URL}"
echo

for topic in "${TOPICS[@]}"; do
  echo "═══ TOPIC: ${topic} ═══"

  resp=$(curl -s -X POST "${BASE_URL}/api/generate?debug=1&compare=1" \
    -H "Content-Type: application/json" \
    -H "x-debug-key: ${DEBUG_KEY}" \
    -d "{\"topic\": \"${topic}\"}")

  if echo "$resp" | jq -e '.error' > /dev/null 2>&1; then
    echo "  ERROR: $(echo "$resp" | jq -r '.error')"
    echo
    continue
  fi

  self_idx=$(echo "$resp" | jq -r '.selfPick.index')
  self_reason=$(echo "$resp" | jq -r '.selfPick.reason // "(no reason given)"')
  self_bar=$(echo "$resp" | jq -r --argjson i "$self_idx" '.survivors[$i]' | tr '\n' ' / ')

  sep_idx=$(echo "$resp" | jq -r '.separatePick.index // empty')
  if [[ -z "$sep_idx" ]]; then
    echo "  [self]      ${self_bar}"
    echo "              reason: ${self_reason}"
    echo "  [separate]  (skipped — fewer than 2 survivors, or the judge call failed)"
  else
    sep_reason=$(echo "$resp" | jq -r '.separatePick.reason // "(no reason given)"')
    sep_bar=$(echo "$resp" | jq -r --argjson i "$sep_idx" '.survivors[$i]' | tr '\n' ' / ')
    echo "  [self]      ${self_bar}"
    echo "              reason: ${self_reason}"
    echo "  [separate]  ${sep_bar}"
    echo "              reason: ${sep_reason}"
    if [[ "$self_idx" == "$sep_idx" ]]; then
      echo "              (agreed with self-rank)"
    fi
  fi
  echo
done

echo "Done. Same candidate slate both times — any difference above is genuinely about judging, not luck of the draw."
