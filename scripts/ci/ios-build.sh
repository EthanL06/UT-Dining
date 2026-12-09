#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'Usage: scripts/ci/ios-build.sh preview | production' \
    '' \
    'Builds the iOS app with eas build --local on this Mac (a GitHub macOS runner in CI), so it' \
    'never counts against the EAS free plan'"'"'s monthly iOS builds. Signing comes from EAS.' \
    '  preview     UT Dining (Dev). Uploaded with eas upload, so it gets an install page on expo.dev' \
    '              and counts as the dev build for its fingerprint (mobile-preview.sh finds it).' \
    '  production  The App Store app. SUBMIT=1 sends it to App Store Connect with eas submit.' \
    '' \
    'Env: EXPO_TOKEN. FINGERPRINT (preview) pins the runtime to the fingerprint mobile-preview.sh' \
    'publishes for, and the build fails if the app ends up on another one. OUT (default .context/ios-build).' \
    'Writes ipa, runtime, build-url and submitted to $GITHUB_OUTPUT when set.'
}

profile="${1:-}"
case "$profile" in
  preview | production) ;;
  -h | --help)
    usage
    exit 0
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac

die() {
  printf 'ios-build: %s\n' "$*" >&2
  exit 1
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="${OUT:-$ROOT/.context/ios-build}"
[[ -n "${EXPO_TOKEN:-}" ]] || die "EXPO_TOKEN is not set"
command -v eas >/dev/null || die "eas-cli is not installed"
command -v fastlane >/dev/null || die "fastlane is not installed (brew install fastlane)"
command -v pod >/dev/null || die "CocoaPods is not installed"
[[ "$(uname)" == Darwin ]] || die "iOS builds need macOS"

mkdir -p "$OUT"
ipa="$OUT/ut-dining-$profile.ipa"
rm -f "$ipa"

cd "$ROOT/apps/mobile"
if [[ "$profile" == preview ]]; then
  export APP_VARIANT=preview DEV_UPDATES=1
  if [[ -n "${FINGERPRINT:-}" ]]; then
    export EXPO_UPDATES_FINGERPRINT_OVERRIDE="$FINGERPRINT"
  fi
else
  unset APP_VARIANT DEV_UPDATES FINGERPRINT
fi

message="${BUILD_MESSAGE:-$(git log -1 --format=%h) on GitHub}"
start="$(date +%s)"
eas build --local --platform ios --profile "$profile" --non-interactive --output "$ipa" --message "$message"
[[ -s "$ipa" ]] || die "eas build --local made no IPA"
echo "Built $ipa in $(( ($(date +%s) - start) / 60 )) min"

plist="$(mktemp -d)"
unzip -q -o "$ipa" 'Payload/*.app/Expo.plist' 'Payload/*.app/Info.plist' 'Payload/*.app/EXUpdates.bundle/*' -d "$plist"
runtime="$(plutil -extract EXUpdatesRuntimeVersion raw "$plist"/Payload/*.app/Expo.plist)"
if [[ "$runtime" == file:* ]]; then
  runtime_file="$(echo "$plist"/Payload/*.app/EXUpdates.bundle/"${runtime#file:}")"
  [[ -s "$runtime_file" ]] || die "Expo.plist points the runtime at ${runtime#file:}, which the app does not contain"
  runtime="$(tr -d '[:space:]' <"$runtime_file")"
fi
bundle="$(plutil -extract CFBundleIdentifier raw "$plist"/Payload/*.app/Info.plist)"
build_number="$(plutil -extract CFBundleVersion raw "$plist"/Payload/*.app/Info.plist)"
echo "Bundle $bundle, build $build_number, runtime $runtime"
if [[ "$profile" == preview ]]; then
  [[ "$bundle" == com.ethanl06.ut-dining.dev ]] || die "preview built bundle $bundle, expected the dev bundle"
  if [[ -n "${FINGERPRINT:-}" && "$runtime" != "$FINGERPRINT" ]]; then
    die "the app runs updates for runtime $runtime, not $FINGERPRINT, so the preview updates would never load"
  fi
else
  [[ "$bundle" == com.ethanl06.ut-dining ]] || die "production built bundle $bundle, expected the App Store bundle"
fi

build_url=""
submitted=false
if [[ "$profile" == preview ]]; then
  build_url="$(eas upload --platform ios --build-path "$ipa" --fingerprint "$runtime" --json --non-interactive | jq -r '.url')"
  [[ -n "$build_url" && "$build_url" != null ]] || die "eas upload returned no link"
  echo "Install page: $build_url"
elif [[ "${SUBMIT:-0}" == 1 ]]; then
  eas submit --platform ios --profile production --path "$ipa" --non-interactive --wait
  submitted=true
fi

if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  {
    echo "ipa=$ipa"
    echo "runtime=$runtime"
    echo "build-number=$build_number"
    echo "build-url=$build_url"
    echo "submitted=$submitted"
  } >>"$GITHUB_OUTPUT"
fi
