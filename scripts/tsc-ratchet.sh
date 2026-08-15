#!/usr/bin/env bash
#
# tsc ratchet — makes a permanently-red type check into a gate that can actually block.
#
# WHY THIS EXISTS
#   `npm run check` reported 308 errors across 59 files on 2026-08-15 and has never passed.
#   A gate that never passes blocks nothing, and a new error is invisible among the old ones —
#   which is how CLAUDE.md came to describe it as "the only automated gate this repo has"
#   without anyone noticing it was red. This script fixes that without a 308-error burndown:
#   the count may fall, never rise.
#
#   Per-file, not just total: fixing three errors in A while adding three in B leaves the
#   total flat and still fails here. That is the whole point.
#
# USAGE
#   npm run check:ratchet             # verify — exit 1 on any regression
#   npm run check:ratchet -- --update # re-baseline after a genuine improvement (deliberate)
#
# See .claude/rules/gate-ladder.md — this is the rung-2 gate for type errors.

set -uo pipefail

cd "$(dirname "$0")/.."

BASELINE_FILE=".tsc-baseline"
UPDATE=0
[ "${1:-}" = "--update" ] && UPDATE=1

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
RAW="$TMP_DIR/raw.txt"
CURRENT="$TMP_DIR/current.txt"

echo "Running tsc..."
npx tsc --noEmit 2>&1 | grep -E "error TS" > "$RAW" || true

# "<count> <file>" per file, sorted by file
sed 's/(.*//' "$RAW" | sort | uniq -c | awk '{print $1, $2}' | sort -k2 > "$CURRENT"
TOTAL=$(wc -l < "$RAW" | tr -d ' ')

if [ "$UPDATE" = "1" ]; then
  cp "$CURRENT" "$BASELINE_FILE"
  echo "Baseline updated: $TOTAL errors across $(wc -l < "$CURRENT" | tr -d ' ') files."
  echo "Commit $BASELINE_FILE with the change that earned it."
  exit 0
fi

if [ ! -f "$BASELINE_FILE" ]; then
  echo "No $BASELINE_FILE found. Create one with: npm run check:ratchet -- --update"
  exit 1
fi

BASE_TOTAL=$(awk '{sum += $1} END {print sum + 0}' "$BASELINE_FILE")

REGRESSIONS="$TMP_DIR/regressions.txt"
awk '
  NR == FNR { base[$2] = $1; next }
  { if ($1 > (($2 in base) ? base[$2] : 0)) printf "%s %d %d\n", $2, (($2 in base) ? base[$2] : 0), $1 }
' "$BASELINE_FILE" "$CURRENT" > "$REGRESSIONS"

if [ -s "$REGRESSIONS" ]; then
  echo
  echo "TYPE ERROR RATCHET FAILED — new type errors were introduced."
  echo
  while read -r file was now; do
    echo "  $file: $was -> $now"
    grep -E "^$file\(" "$RAW" | sed 's/^/      /'
  done < "$REGRESSIONS"
  echo
  echo "  Total: $BASE_TOTAL -> $TOTAL"
  echo
  echo "  Fix the errors above. The baseline is a ceiling, not a target."
  echo "  If you genuinely reduced errors elsewhere and this file was already dirty,"
  echo "  re-baseline deliberately: npm run check:ratchet -- --update"
  exit 1
fi

if [ "$TOTAL" -lt "$BASE_TOTAL" ]; then
  echo
  echo "Type errors DOWN: $BASE_TOTAL -> $TOTAL. Ratchet the baseline in:"
  echo "  npm run check:ratchet -- --update"
  echo
fi

echo "Ratchet OK — $TOTAL errors, baseline $BASE_TOTAL, no file regressed."
exit 0
