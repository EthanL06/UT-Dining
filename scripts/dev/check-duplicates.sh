#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

if node scripts/dev/duplicates.ts "$@"; then
  ok "no new copied UI code"
  exit 0
fi
bad "new copied UI code. Move it into a shared component (components/ui) or a helper and use it from both places; the baseline only holds copies that predate the check"
exit 1
