#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'Usage: scripts/ci/ios-device-sign.sh --app <path> --creds <dir> --entitlements-dir <dir> --out <ipa>' \
    '' \
    'Signs an unsigned iOS .app bundle (including embedded frameworks and ExpoWidgetsTarget.appex)' \
    'using the EAS distribution certificate and provisioning profiles in --creds, verifies the' \
    'signature with codesign --verify --deep --strict, and packs a signed .ipa at --out.'
}

die() {
  printf 'ios-device-sign: %s\n' "$*" >&2
  exit 1
}

APP_SRC=""
CREDS_DIR=""
ENTITLEMENTS_DIR=""
OUT_IPA=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --app) APP_SRC="${2:-}"; shift ;;
    --creds) CREDS_DIR="${2:-}"; shift ;;
    --entitlements-dir) ENTITLEMENTS_DIR="${2:-}"; shift ;;
    --out) OUT_IPA="${2:-}"; shift ;;
    -h | --help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done

[[ -d "$APP_SRC" ]] || die "--app does not exist: $APP_SRC"
[[ -d "$CREDS_DIR" ]] || die "--creds does not exist: $CREDS_DIR"
[[ -n "$OUT_IPA" ]] || die "--out is required"
[[ "$(uname)" == Darwin ]] || die "iOS signing needs macOS"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p "$(dirname "$OUT_IPA")"
OUT_IPA="$(cd "$(dirname "$OUT_IPA")" && pwd)/$(basename "$OUT_IPA")"

work="$(mktemp -d)"
keychain="$work/signing.keychain-db"
orig_keychains=()
while IFS= read -r kc; do
  kc="$(printf '%s' "$kc" | sed 's/^[[:space:]]*"//; s/"[[:space:]]*$//')"
  [[ -n "$kc" ]] && orig_keychains+=("$kc")
done < <(security list-keychains -d user)

cleanup() {
  if [[ -f "$keychain" ]]; then
    security delete-keychain "$keychain" >/dev/null 2>&1 || true
  fi
  if [[ ${#orig_keychains[@]} -gt 0 ]]; then
    security list-keychains -d user -s "${orig_keychains[@]}" >/dev/null 2>&1 || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT

kc_pass="$(openssl rand -hex 24)"
p12_pass="$(cat "$CREDS_DIR/dist.password")"

security create-keychain -p "$kc_pass" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security unlock-keychain -p "$kc_pass" "$keychain"
security list-keychains -d user -s "$keychain" "${orig_keychains[@]}"
security import "$CREDS_DIR/dist.p12" -k "$keychain" -P "$p12_pass" -T /usr/bin/codesign -T /usr/bin/security >/dev/null
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kc_pass" "$keychain" >/dev/null

identity="$(security find-identity -v -p codesigning "$keychain" | awk '/^[[:space:]]*[0-9]+\)/ { print $2; exit }')"
[[ -n "$identity" ]] || die "no codesigning identity found after importing $CREDS_DIR/dist.p12"

app_name="$(basename "$APP_SRC")"
mkdir -p "$work/Payload"
staged_app="$work/Payload/$app_name"
cp -Rp "$APP_SRC" "$staged_app"

find "$staged_app" -name '_CodeSignature' -type d -exec rm -rf {} +

sign_nested_frameworks() {
  local fw_dir="$1"
  [[ -d "$fw_dir" ]] || return 0
  local item
  for item in "$fw_dir"/*.dylib "$fw_dir"/*.framework; do
    [[ -e "$item" ]] || continue
    codesign --force --sign "$identity" --keychain "$keychain" --timestamp=none "$item"
  done
}

widget_appex="$staged_app/PlugIns/ExpoWidgetsTarget.appex"
if [[ -d "$widget_appex" ]]; then
  [[ -f "$CREDS_DIR/widgets.mobileprovision" ]] || die "missing widgets.mobileprovision for ExpoWidgetsTarget.appex"
  cp "$CREDS_DIR/widgets.mobileprovision" "$widget_appex/embedded.mobileprovision"
  sign_nested_frameworks "$widget_appex/Frameworks"

  widgets_target_ent=""
  if [[ -n "$ENTITLEMENTS_DIR" && -f "$ENTITLEMENTS_DIR/widgets.entitlements" ]]; then
    widgets_target_ent="$ENTITLEMENTS_DIR/widgets.entitlements"
  fi
  widgets_merged_ent="$work/widgets.entitlements.plist"
  node "$ROOT/scripts/ci/ios-eas-creds.mjs" merge-entitlements \
    ${widgets_target_ent:+--target "$widgets_target_ent"} \
    --profile-json "$CREDS_DIR/profiles.json" \
    --role widgets \
    --out "$widgets_merged_ent"

  codesign --force --sign "$identity" --keychain "$keychain" \
    --entitlements "$widgets_merged_ent" \
    --generate-entitlement-der \
    --timestamp=none \
    "$widget_appex"
fi

sign_nested_frameworks "$staged_app/Frameworks"

cp "$CREDS_DIR/main.mobileprovision" "$staged_app/embedded.mobileprovision"

main_target_ent=""
if [[ -n "$ENTITLEMENTS_DIR" && -f "$ENTITLEMENTS_DIR/main.entitlements" ]]; then
  main_target_ent="$ENTITLEMENTS_DIR/main.entitlements"
fi
main_merged_ent="$work/main.entitlements.plist"
node "$ROOT/scripts/ci/ios-eas-creds.mjs" merge-entitlements \
  ${main_target_ent:+--target "$main_target_ent"} \
  --profile-json "$CREDS_DIR/profiles.json" \
  --role main \
  --out "$main_merged_ent"

codesign --force --sign "$identity" --keychain "$keychain" \
  --entitlements "$main_merged_ent" \
  --generate-entitlement-der \
  --timestamp=none \
  "$staged_app"

if [[ -d "$widget_appex" ]]; then
  codesign --verify --deep --strict --verbose=2 "$widget_appex"
fi
codesign --verify --deep --strict --verbose=2 "$staged_app"

rm -f "$OUT_IPA"
(cd "$work" && zip -qry "$OUT_IPA" Payload)
[[ -s "$OUT_IPA" ]] || die "failed to pack signed IPA at $OUT_IPA"
echo "Signed and packed $OUT_IPA"
