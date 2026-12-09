#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

APP_ID="com.ethanl06.ut-dining.dev"
UDID_RE='[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}'
DEVICES_ROOT="${SIM_DEVICES_ROOT:-$HOME/Library/Developer/CoreSimulator/Devices}"

usage() {
  printf '%s\n' \
    'Usage: scripts/dev/ios.sh [--device <name or UDID>] [--force] [--no-bundler] [--key] [expo run:ios args...]' \
    '' \
    'Builds and installs the development client on an iOS Simulator.' \
    'Skips expo prebuild, pod install and xcodebuild when the target simulator or the shared' \
    'cross-worktree cache already holds a development build matching the current native key.' \
    '' \
    '  --device <id>  Target simulator name or UDID (defaults to $SIM, then scripts/dev/sim.sh pick)' \
    '  --force        Rebuild with xcodebuild even when a matching cached build exists (or FORCE=1)' \
    '  --no-bundler   Do not start Metro after launching the app' \
    '  --key          Print the development client native key and exit'
}

common_root() {
  local common
  common="$(git -C "$ROOT" rev-parse --git-common-dir 2>/dev/null || true)"
  if [[ -n "$common" ]]; then
    (cd "$ROOT" && cd "$common/.." && pwd)
  else
    echo "$ROOT"
  fi
}

copy_app() {
  local src="$1" dst="$2"
  rm -rf "$dst"
  mkdir -p "$(dirname "$dst")"
  cp -cR "$src" "$dst" 2>/dev/null || cp -R "$src" "$dst"
}

installed_app_path() {
  local udid="$1" plist
  for plist in "$DEVICES_ROOT/$udid/data/Containers/Bundle/Application/"*/*.app/Info.plist; do
    [[ -f "$plist" ]] || continue
    if [[ "$(plutil -extract CFBundleIdentifier raw "$plist" 2>/dev/null || true)" == "$APP_ID" ]]; then
      dirname "$plist"
      return 0
    fi
  done
  return 1
}

native_key() {
  APP_VARIANT=development \
    EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}" \
    EXPO_PRECOMPILED_FLAVOR="${EXPO_PRECOMPILED_FLAVOR:-debug}" \
    node "$ROOT/scripts/qa/ios-cache-keys.mjs" native-key --profile dev-client
}

DEVICE="${SIM:-}"
FORCE_BUILD="${FORCE:-0}"
NO_BUNDLER=false
KEY_ONLY=false
PASSTHROUGH=false
PORT="${METRO_PORT:-8081}"
EXTRA_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --device|-d)
      DEVICE="${2:-}"
      [[ -n "$DEVICE" ]] || die "--device needs a simulator name or UDID"
      shift 2
      ;;
    --force)
      FORCE_BUILD=1
      shift
      ;;
    --no-bundler)
      NO_BUNDLER=true
      shift
      ;;
    --port|-p)
      PORT="${2:-8081}"
      EXTRA_ARGS+=("$1" "$PORT")
      shift 2
      ;;
    --key)
      KEY_ONLY=true
      shift
      ;;
    --configuration|--scheme|--target|--binary)
      PASSTHROUGH=true
      EXTRA_ARGS+=("$1" "${2:-}")
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      EXTRA_ARGS+=("$1")
      shift
      ;;
  esac
done

if [[ "$KEY_ONLY" == true ]]; then
  native_key
  exit 0
fi

is_mac || die "the iOS Simulator needs macOS with Xcode."
have xcrun || die "xcrun is not available. Install Xcode."

if [[ "$PASSTHROUGH" == true ]]; then
  exec env LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 \
    APP_VARIANT=development \
    EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}" \
    pnpm --filter @ut-dining/mobile exec expo run:ios \
    ${DEVICE:+--device "$DEVICE"} \
    ${EXTRA_ARGS[@]+"${EXTRA_ARGS[@]}"}
fi

if [[ -n "$DEVICE" ]]; then
  if grep -qE "^$UDID_RE$" <<<"$DEVICE"; then
    UDID="$DEVICE"
  else
    UDID="$(SIM="$DEVICE" "$ROOT/scripts/dev/sim.sh" pick)"
  fi
else
  UDID="$("$ROOT/scripts/dev/sim.sh" pick)"
fi

KEY="$(native_key)"
CACHE_DIR="${IOS_DEV_SHELL_DIR:-$(common_root)/.context/ios-dev-shell}"
CACHED_APP="$CACHE_DIR/$KEY/UTDiningDev.app"
STARTED_AT="$(date +%s)"

boot_sim() {
  if ! xcrun simctl list devices booted 2>/dev/null | grep -q "$UDID"; then
    xcrun simctl boot "$UDID" 2>/dev/null || true
    xcrun simctl bootstatus "$UDID" -b >/dev/null
  fi
}

launch_and_metro() {
  xcrun simctl launch "$UDID" "$APP_ID" >/dev/null
  ok "ready in $(( $(date +%s) - STARTED_AT ))s ($KEY)"
  if [[ "$NO_BUNDLER" == true ]]; then
    return 0
  fi
  if port_in_use "$PORT"; then
    note "Metro is already running on port $PORT"
    return 0
  fi
  exec env APP_VARIANT=development pnpm --filter @ut-dining/mobile exec expo start --dev-client --port "$PORT"
}

if [[ "$FORCE_BUILD" != 1 ]]; then
  if INSTALLED="$(installed_app_path "$UDID")" && [[ -d "$INSTALLED/EXDevLauncher.bundle" ]] && [[ -f "$INSTALLED/UTDiningNativeKey" ]] && [[ "$(cat "$INSTALLED/UTDiningNativeKey")" == "$KEY" ]]; then
    step "Native code unchanged ($KEY); reusing installed dev build on $UDID"
    boot_sim
    launch_and_metro
    exit 0
  fi

  if [[ -d "$CACHED_APP" && -d "$CACHED_APP/EXDevLauncher.bundle" ]]; then
    step "Native code unchanged ($KEY); installing cached dev build onto $UDID"
    boot_sim
    xcrun simctl install "$UDID" "$CACHED_APP"
    if INSTALLED="$(installed_app_path "$UDID")"; then
      printf '%s\n' "$KEY" > "$INSTALLED/UTDiningNativeKey"
    fi
    launch_and_metro
    exit 0
  fi
fi

step "Building development client for $UDID ($KEY)"
CC_ENV=()
if have ccache; then
  CC_ENV+=(USE_CCACHE="${USE_CCACHE:-1}")
fi

LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 \
  APP_VARIANT=development \
  EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}" \
  EXPO_PRECOMPILED_FLAVOR="${EXPO_PRECOMPILED_FLAVOR:-debug}" \
  ${CC_ENV[@]+"${CC_ENV[@]}"} \
  pnpm --filter @ut-dining/mobile exec expo run:ios \
    --device "$UDID" \
    --no-bundler \
    ${EXTRA_ARGS[@]+"${EXTRA_ARGS[@]}"}

if INSTALLED="$(installed_app_path "$UDID")" && [[ -d "$INSTALLED/EXDevLauncher.bundle" ]]; then
  printf '%s\n' "$KEY" > "$INSTALLED/UTDiningNativeKey"
  copy_app "$INSTALLED" "$CACHED_APP"
  ok "cached dev build at $CACHED_APP"
fi

launch_and_metro
