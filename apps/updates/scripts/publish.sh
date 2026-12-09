#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'Usage: apps/updates/scripts/publish.sh <channel> [--production] [--message <text>] [--dist <dir>] [--dry-run]' \
    '' \
    'Exports the iOS JS bundle with the matching EAS environment, signs the manifest and' \
    'uploads it to the update server (updates.utdining.app, or OTA_URL).' \
    'production uses the App Store app config and needs --production; every other channel' \
    'uses the dev app config (UT Dining (Dev), dev Supabase).' \
    '' \
    'Needs OTA_PUBLISH_TOKEN_DEV and OTA_PRIVATE_KEY_DEV (or _PROD for production).' \
    'With EXPO_TOKEN and eas-cli it bundles with the EAS environment variables,' \
    'otherwise with the .env files in apps/mobile.' \
    'Prints the published update as JSON on the last lines.'
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"

die() {
  printf 'ota-publish: %s\n' "$*" >&2
  exit 1
}

channel=""
production=false
message=""
dist=""
dry_run=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --production) production=true ;;
    --message) message="${2:-}"; shift ;;
    --dist) dist="${2:-}"; shift ;;
    --dry-run) dry_run=--dry-run ;;
    -h | --help) usage; exit 0 ;;
    -*) usage >&2; exit 2 ;;
    *) channel="$1" ;;
  esac
  shift
done

[[ -n "$channel" ]] || { usage >&2; exit 2; }
command -v jq >/dev/null || die "jq is not installed"

if [[ "$channel" == production ]]; then
  [[ "$production" == true ]] || die "production needs --production"
  unset APP_VARIANT DEV_UPDATES
  environment=production
  expected_bundle=com.ethanl06.ut-dining
else
  [[ "$production" == false ]] || die "--production is only for the production channel"
  export APP_VARIANT=preview
  export DEV_UPDATES=1
  environment=preview
  expected_bundle=com.ethanl06.ut-dining.dev
fi

cd "$ROOT/apps/mobile"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
dist="${dist:-$work/dist}"

npx expo config --json --type public >"$work/config.json"
bundle="$(jq -r '.ios.bundleIdentifier' "$work/config.json")"
[[ "$bundle" == "$expected_bundle" ]] || die "$channel resolved to bundle $bundle, expected $expected_bundle"
runtime="$(npx expo-updates runtimeversion:resolve --platform ios | jq -r '.runtimeVersion')"
[[ -n "$runtime" && "$runtime" != null ]] || die "could not resolve the iOS runtime version"
echo "Channel $channel, runtime $runtime" >&2

export_cmd="npx expo export --platform ios --output-dir $(printf '%q' "$dist") --dump-sourcemap"
if [[ -n "${EXPO_TOKEN:-}" ]] && command -v eas >/dev/null; then
  eas env:exec "$environment" "$export_cmd" --non-interactive >&2
else
  echo "No EXPO_TOKEN or eas-cli, so the bundle uses the .env files in apps/mobile" >&2
  bash -c "$export_cmd" >&2
fi

args=(--channel "$channel" --runtime-version "$runtime" --dist "$dist" --config "$work/config.json" --message "$message"
  --git-commit "$(git rev-parse HEAD)")
[[ "$production" == true ]] && args+=(--production)
[[ -n "$dry_run" ]] && args+=("$dry_run")
node "$ROOT/apps/updates/scripts/publish.ts" "${args[@]}"
