#!/usr/bin/env bash
set -euo pipefail

. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

PROFILE="${PROFILE:-smoke}"
OUT="${TMPDIR:-/tmp}/ut-dining-load-$PROFILE.json.gz"

have k6 || die "Install k6 first (brew install k6), or run the Load test (dev) workflow in GitHub Actions."
[[ -n "${SUPABASE_DEV_URL:-}" && -n "${SUPABASE_DEV_ANON_KEY:-}" && -n "${SUPABASE_DEV_SERVICE_KEY:-}" ]] ||
  die "Set SUPABASE_DEV_URL, SUPABASE_DEV_ANON_KEY and SUPABASE_DEV_SERVICE_KEY."
[[ "$SUPABASE_DEV_URL" != *"$PROD_REF"* ]] || die "SUPABASE_DEV_URL points at production."

export SUPABASE_URL="$SUPABASE_DEV_URL"
export SUPABASE_ANON_KEY="$SUPABASE_DEV_ANON_KEY"
export SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_DEV_SERVICE_KEY"
export PROFILE

step "k6 $PROFILE against dev"
status=0
k6 run --quiet --out "json=$OUT" "$ROOT/scripts/load/app-traffic.js" || status=$?

step "Remove load test devices"
node "$ROOT/scripts/load/cleanup.ts"

step "Report"
node "$ROOT/scripts/load/report.ts" "$OUT"
[[ "$status" == 0 ]] && ok "every threshold held" || warn "k6 thresholds crossed (exit $status), see the report above"
