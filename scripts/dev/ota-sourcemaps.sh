#!/usr/bin/env bash
set -euo pipefail

. "$(dirname "$0")/lib.sh"

HOG_VERSION="1.1.1"
DIST="${1:-$ROOT/apps/mobile/dist}"

step "Upload OTA source maps to PostHog error tracking"
[[ -d "$DIST" ]] || die "no export at $DIST. Run it from the folder where eas update wrote dist/, or pass DIST=<dir>"
[[ -n "${HOG_PERSONAL_API_KEY:-}" ]] || die "HOG_PERSONAL_API_KEY is not set (PostHog personal API key with error_tracking:write)"
[[ -n "${HOG_PROJECT_ID:-}" ]] || die "HOG_PROJECT_ID is not set (193923)"

maps="$(find "$DIST" -name '*.hbc.map' | wc -l | tr -d ' ')"
[[ "$maps" != "0" ]] || die "no Hermes source maps in $DIST"
note "$maps Hermes source map(s) in $DIST"

npx -y "hog@$HOG_VERSION" error-tracking upload "$DIST" --kind hermes --skip-on-conflict
ok "uploaded"
