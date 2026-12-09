#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

if node scripts/dev/repo-rules.ts "$@"; then
  ok "workflows pinned and bounded, edge function pins exact, agent docs point at real files, view functions tested"
  exit 0
fi
bad "repo rule findings above. Fix the file, or the doc that points at it"
exit 1
