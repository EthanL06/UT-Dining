#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: scripts/qa/ios-sim-app.sh [--out <dir>] [--shells <dir>] [--key] [--swap <app>] [--no-app-cache]

Builds the release simulator app of com.ethanl06.ut-dining.dev (APP_VARIANT=development) into
<out> (default .context/app), arm64 only.

The native shell is kept in <shells>/<native key>/ (default $IOS_SHELL_DIR, then the shared
repo .context/ios-shell across worktrees). The native key hashes the Xcode version, app.config.js,
app icons, certs, patches and only the native iOS packages in apps/mobile's dependency closure,
so JavaScript and non-mobile changes reuse the native shell.

When a native shell with the same key exists, the script clones it and runs a single Metro pass
(scripts/qa/ios-bundle-swap.mjs) to produce main.jsbundle (Hermes bytecode), assets,
EXUpdates.bundle/app.manifest and EXConstants.bundle/app.config. On local macOS runs, an
app-level cache in .context/ios-app-cache skips even the bundle swap when nothing affecting the
app changed.

  --key           Print the native key and exit.
  --swap <app>    Rebuild only the JavaScript of an existing simulator .app in place.
  --no-app-cache  Skip the local built-app cache and always rebuild the JS bundle.

EXPO_PUBLIC_* variables are read when the bundle is built, so set them the same way for every run.
USAGE
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMMON_GIT="$(git -C "$ROOT" rev-parse --git-common-dir 2>/dev/null || true)"
if [[ -n "$COMMON_GIT" ]]; then
  COMMON_ROOT="$(cd "$ROOT" && cd "$COMMON_GIT/.." && pwd)"
else
  COMMON_ROOT="$ROOT"
fi
MOBILE="$ROOT/apps/mobile"
OUT="$ROOT/.context/app"
SHELLS="${IOS_SHELL_DIR:-$COMMON_ROOT/.context/ios-shell}"
METRO_CACHE="${METRO_CACHE_DIR:-$COMMON_ROOT/.context/metro-cache}"
APP_CACHE="${IOS_APP_CACHE_DIR:-$COMMON_ROOT/.context/ios-app-cache}"
MODE=build
SWAP_APP=""
USE_APP_CACHE=true
if [[ "${CI:-}" == true || "${GITHUB_ACTIONS:-}" == true ]]; then
  USE_APP_CACHE=false
fi
export APP_VARIANT="${APP_VARIANT:-development}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --out) OUT="$2"; shift 2 ;;
    --shells) SHELLS="$2"; shift 2 ;;
    --key) MODE=key; shift ;;
    --swap) MODE=swap; SWAP_APP="$2"; shift 2 ;;
    --no-app-cache) USE_APP_CACHE=false; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "ios-sim-app: unknown option $1" >&2; usage >&2; exit 2 ;;
  esac
done

fail() { echo "ios-sim-app: $*" >&2; exit 1; }
step() { echo "==> $*"; }

copy_app() {
  local src="$1" dst="$2"
  rm -rf "$dst"
  mkdir -p "$(dirname "$dst")"
  cp -cR "$src" "$dst" 2>/dev/null || cp -R "$src" "$dst"
}

native_key() {
  local key
  key="$(cd "$ROOT" && node "$ROOT/scripts/qa/ios-cache-keys.mjs" native-key --profile sim-release)"
  [[ -n "$key" ]] || fail "could not compute the native key."
  echo "$key"
}

app_key() {
  cd "$ROOT" && node "$ROOT/scripts/qa/ios-cache-keys.mjs" app-key
}

find_hermesc() {
  local pods="$MOBILE/ios/Pods/hermes-engine/destroot/bin/hermesc"
  if [[ -x "$pods" ]]; then
    echo "$pods"
    return
  fi
  (cd "$MOBILE" && node -p "require('path').join(require('path').dirname(require.resolve('hermes-compiler/package.json', {paths: [require('path').dirname(require.resolve('react-native/package.json'))]})), 'hermesc', 'osx-bin', 'hermesc')")
}

metro_cache_dir() {
  local values
  values="$(env | grep -E '^(EXPO_PUBLIC_[A-Z0-9_]*|APP_VARIANT|NODE_ENV)=' | LC_ALL=C sort | shasum | cut -c1-12)"
  echo "$METRO_CACHE/$values"
}

swap_bundle() {
  local app hermesc
  app="$(cd "$1" && pwd)"
  hermesc="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"
  [[ -f "$app/Info.plist" ]] || fail "$app has no Info.plist."
  [[ -x "$hermesc" ]] || fail "no hermesc at $hermesc."
  EXPO_METRO_CACHE_OUTPUT_DIR="$(metro_cache_dir)"
  export EXPO_METRO_CACHE_OUTPUT_DIR
  mkdir -p "$EXPO_METRO_CACHE_OUTPUT_DIR"
  step "Bundling JavaScript, Hermes bytecode and metadata (Metro cache $EXPO_METRO_CACHE_OUTPUT_DIR)"
  node "$ROOT/scripts/qa/ios-bundle-swap.mjs" "$MOBILE" "$app" "$hermesc" "${HERMESC_OPT:--Og}"
  unset EXPO_METRO_CACHE_OUTPUT_DIR
  if [[ -d "$app/_CodeSignature" ]]; then
    codesign --force --sign - --timestamp=none "$app" >/dev/null
  fi
}

ccache_wrappers() {
  local dir="$1" ccache conf
  ccache="$(command -v ccache)"
  conf="$(cd "$MOBILE" && node -p "require('path').join(require('path').dirname(require.resolve('react-native/package.json')), 'scripts', 'xcode', 'ccache.conf')")"
  mkdir -p "$dir"
  printf '#!/bin/sh\nexport CCACHE_CONFIGPATH="${CCACHE_CONFIGPATH:-%s}"\nexec "%s" clang "$@"\n' "$conf" "$ccache" > "$dir/clang"
  printf '#!/bin/sh\nexport CCACHE_CONFIGPATH="${CCACHE_CONFIGPATH:-%s}"\nexec "%s" clang++ "$@"\n' "$conf" "$ccache" > "$dir/clang++"
  chmod +x "$dir/clang" "$dir/clang++"
}

build_native() {
  local shell="$1" workspace scheme app cc_args=() wrappers
  export EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}"
  export EXPO_PRECOMPILED_FLAVOR="${EXPO_PRECOMPILED_FLAVOR:-release}"
  step "Generating the iOS project (precompiled Expo modules: $EXPO_USE_PRECOMPILED_MODULES)"
  (cd "$MOBILE" && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo prebuild --platform ios)
  if [[ "${USE_CCACHE:-}" == 1 ]] && command -v ccache >/dev/null; then
    wrappers="$MOBILE/ios/build/ccache-bin"
    ccache_wrappers "$wrappers"
    cc_args=(CC="$wrappers/clang" CXX="$wrappers/clang++")
    ccache -z >/dev/null
    step "Compiling C, C++ and Objective-C through ccache ($(ccache -k cache_dir))"
  fi
  cd "$MOBILE/ios"
  workspace="$(ls -d ./*.xcworkspace 2>/dev/null | head -1)"
  [[ -n "$workspace" ]] || fail "expo prebuild made no Xcode workspace, so pod install failed. See its output above."
  workspace="${workspace#./}"
  scheme="${workspace%.xcworkspace}"
  step "Building native shell $scheme for the simulator (arm64). Log: apps/mobile/ios/build.log"
  SKIP_BUNDLING=1 \
  xcodebuild \
    -workspace "$workspace" \
    -scheme "$scheme" \
    -configuration Release \
    -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath build \
    -showBuildTimingSummary \
    ARCHS=arm64 \
    ONLY_ACTIVE_ARCH=YES \
    CODE_SIGNING_ALLOWED=NO \
    CLANG_ENABLE_EXPLICIT_MODULES=NO \
    SWIFT_OPTIMIZATION_LEVEL=-Onone \
    ENABLE_DEBUG_DYLIB=NO \
    DEBUG_INFORMATION_FORMAT=dwarf \
    GCC_GENERATE_DEBUGGING_SYMBOLS=NO \
    DWARF_DSYM_FILE_SHOULD_ACCOMPANY_PRODUCT=NO \
    COMPILER_INDEX_STORE_ENABLE=NO \
    ENABLE_TESTABILITY=NO \
    STRIP_INSTALLED_PRODUCT=NO \
    DEPLOYMENT_POSTPROCESSING=NO \
    ${cc_args[@]+"${cc_args[@]}"} \
    > build.log 2>&1 || {
      grep -nE "error:|Error:|@build-script-error|BUILD FAILED" -A8 build.log | head -150
      fail "xcodebuild failed. See apps/mobile/ios/build.log"
    }
  sed -n '/Build Timing Summary/,$p' build.log | grep -E "seconds|BUILD" | sort -t'|' -k2 -rn | head -15 || true
  tail -3 build.log
  if [[ ${#cc_args[@]} -gt 0 ]]; then
    ccache -s || true
  fi
  app="$(ls -d build/Build/Products/Release-iphonesimulator/*.app | head -1)"
  rm -rf "$shell"
  mkdir -p "$shell"
  copy_app "$app" "$shell/$(basename "$app")"
  cp "$(find_hermesc)" "$shell/hermesc"
  cd "$ROOT"
}

prune_app_cache() {
  [[ -d "$APP_CACHE" ]] || return 0
  local count=0 entry
  while IFS= read -r entry; do
    [[ -n "$entry" ]] || continue
    count=$((count + 1))
    if [[ "$count" -gt 3 ]]; then
      rm -rf "$APP_CACHE/$entry"
    fi
  done < <(ls -1t "$APP_CACHE" 2>/dev/null || true)
}

[[ "$(uname)" == "Darwin" ]] || fail "needs macOS with Xcode."

case "$MODE" in
  key)
    native_key
    exit 0
    ;;
  swap)
    [[ -d "$SWAP_APP" ]] || fail "no app at $SWAP_APP."
    swap_bundle "$(cd "$SWAP_APP" && pwd)" "$(find_hermesc)"
    exit 0
    ;;
esac

if [[ "$USE_APP_CACHE" == true ]]; then
  AKEY="$(app_key)"
  CACHED_APP="$(ls -d "$APP_CACHE/$AKEY"/*.app 2>/dev/null | head -1 || true)"
  if [[ -n "$CACHED_APP" && -f "$CACHED_APP/main.jsbundle" ]]; then
    step "Reusing cached simulator app $AKEY"
    rm -rf "$OUT"
    mkdir -p "$OUT"
    OUT="$(cd "$OUT" && pwd)"
    copy_app "$CACHED_APP" "$OUT/$(basename "$CACHED_APP")"
    echo "App: $OUT/$(basename "$CACHED_APP")"
    exit 0
  fi
fi

KEY="$(native_key)"
SHELL_DIR="$SHELLS/$KEY"
if ! ls -d "$SHELL_DIR"/*.app >/dev/null 2>&1 || [[ ! -x "$SHELL_DIR/hermesc" ]]; then
  step "No native build for $KEY. Building one."
  build_native "$SHELL_DIR"
else
  step "Reusing the native build $KEY"
fi

rm -rf "$OUT"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
SHELL_APP="$(ls -d "$SHELL_DIR"/*.app | head -1)"
copy_app "$SHELL_APP" "$OUT/$(basename "$SHELL_APP")"
APP="$OUT/$(basename "$SHELL_APP")"
swap_bundle "$APP" "$SHELL_DIR/hermesc"

if [[ "$USE_APP_CACHE" == true && -n "${AKEY:-}" ]]; then
  copy_app "$APP" "$APP_CACHE/$AKEY/$(basename "$APP")"
  prune_app_cache
fi

echo "App: $APP"
