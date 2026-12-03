#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

if node scripts/dev/ui-rules.ts "$@"; then
  ok "no new raw colors, spacing numbers, fixed inline styles, unlabeled icon buttons or hand-rolled dates"
  exit 0
fi
bad "new UI rule findings (AGENTS.md, Conventions: Design tokens). Fix them; the baseline only holds code that predates the rule"
exit 1
