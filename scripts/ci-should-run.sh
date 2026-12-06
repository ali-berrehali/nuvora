#!/usr/bin/env bash
# Decides whether the Nuvora Pipeline needs to run for this event.
#
# Writes `should_run=true|false` to $GITHUB_OUTPUT (or stdout outside Actions).
# The pipeline is skipped only when every changed file is documentation or
# belongs to the Python visual-search service, which has its own workflow.
#
# Usage: scripts/ci-should-run.sh <base-sha> <head-sha>
# An empty or all-zero base (manual runs, new branches) always runs.
set -euo pipefail

BASE="${1:-}"
HEAD="${2:-HEAD}"
OUT="${GITHUB_OUTPUT:-/dev/stdout}"

# Files matching this pattern do not affect the Node build or tests.
SKIP_PATTERN='(\.md$|^LICENSE$|^CODEOWNERS$|^\.github/FUNDING\.yml$|^\.github/ISSUE_TEMPLATE/|^\.github/pull_request_template\.md$|^visual-search/|^\.github/workflows/visual-search\.yml$|^thoughts/|^memory/)'

# Markdown that a build depends on (placeholders that keep src/admin present).
KEEP_PATTERN='^packages/plugins/[^/]+/src/admin/README\.md$'

decide() {
  echo "should_run=$1" >> "$OUT"
  echo "should_run=$1 ($2)"
}

if [ -z "$BASE" ] || [[ "$BASE" =~ ^0+$ ]]; then
  decide true "no base commit to compare against"
  exit 0
fi

if ! CHANGED="$(git diff --name-only "$BASE" "$HEAD" 2>/dev/null)"; then
  decide true "could not diff $BASE..$HEAD"
  exit 0
fi

if [ -z "$CHANGED" ]; then
  decide true "empty diff"
  exit 0
fi

echo "Changed files:"
echo "$CHANGED" | sed 's/^/  /'

RELEVANT="$(echo "$CHANGED" | grep -Ev "$SKIP_PATTERN" || true)"
PROTECTED="$(echo "$CHANGED" | grep -E "$KEEP_PATTERN" || true)"

if [ -n "$RELEVANT" ] || [ -n "$PROTECTED" ]; then
  decide true "code or build inputs changed"
else
  decide false "only documentation or visual-search changed"
fi
