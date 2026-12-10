#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'Usage: scripts/ci/ios-build.sh preview | production' \
    '' \
    'Builds a signed iOS device IPA on macOS (GitHub macOS runners in CI) without using EAS' \
    'build quota. Signing credentials, EAS environment variables and remote buildNumber' \
    'auto-increment come from EAS via EXPO_TOKEN.' \
    '  preview     UT Dining (Dev). Uploaded with eas upload, so it gets an install page on expo.dev' \
    '              and counts as the dev build for its fingerprint (mobile-preview.sh finds it).' \
    '  production  The App Store app. SUBMIT=1 sends it to App Store Connect with eas submit.' \
    '' \
    'Modes (IOS_BUILD_MODE, default fast):' \
    '  fast       Reuses a cached unsigned native device shell when native inputs match, swapping' \
    '             only the Hermes bundle, assets, Info.plist and Expo.plist then re-signing. On a' \
    '             native miss, builds in place with xcodebuild using cached DerivedData, SPM,' \
    '             ccache, CocoaPods and precompiled Expo modules.' \
    '  eas-local  Fallback to eas build --local with a fixed working dir, ccache and caches.' \
    '' \
    'Env: EXPO_TOKEN. FINGERPRINT (preview) pins the runtime to the fingerprint mobile-preview.sh' \
    'publishes for. OUT (default .context/ios-build). Writes ipa, runtime, build-number, build-url,' \
    'submitted, shell-built and shell-key to $GITHUB_OUTPUT when set.'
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

step() {
  printf '==> %s\n' "$*"
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MOBILE="$ROOT/apps/mobile"
OUT="${OUT:-$ROOT/.context/ios-build}"
MODE="${IOS_BUILD_MODE:-fast}"
METRO_CACHE_BASE="${IOS_METRO_CACHE_DIR:-$ROOT/.context/metro-cache}"

[[ -n "${EXPO_TOKEN:-}" ]] || die "EXPO_TOKEN is not set"
command -v eas >/dev/null || die "eas-cli is not installed"
command -v jq >/dev/null || die "jq is not installed"
[[ "$(uname)" == Darwin ]] || die "iOS builds need macOS"

case "$MODE" in
  fast | eas-local) ;;
  *) die "unknown IOS_BUILD_MODE: $MODE (expected fast or eas-local)" ;;
esac

mkdir -p "$OUT"
ipa="$OUT/ut-dining-$profile.ipa"
rm -f "$ipa"

cd "$MOBILE"
if [[ "$profile" == preview ]]; then
  export APP_VARIANT=preview DEV_UPDATES=1
  if [[ -n "${FINGERPRINT:-}" ]]; then
    export EXPO_UPDATES_FINGERPRINT_OVERRIDE="$FINGERPRINT"
  fi
else
  unset APP_VARIANT DEV_UPDATES FINGERPRINT
fi

work="$(mktemp -d)"
cleanup() {
  rm -rf "$work"
}
trap cleanup EXIT

find_hermesc() {
  local pods="$MOBILE/ios/Pods/hermes-engine/destroot/bin/hermesc"
  if [[ -x "$pods" ]]; then
    echo "$pods"
    return
  fi
  (cd "$MOBILE" && node -p "require('path').join(require('path').dirname(require.resolve('hermes-compiler/package.json', {paths: [require('path').dirname(require.resolve('react-native/package.json'))]})), 'hermesc', 'osx-bin', 'hermesc')")
}

ccache_wrappers() {
  local dir="$1" basedir="$2" ccache conf
  ccache="$(command -v ccache)"
  conf="$(cd "$MOBILE" && node -p "require('path').join(require('path').dirname(require.resolve('react-native/package.json')), 'scripts', 'xcode', 'ccache.conf')")"
  mkdir -p "$dir"
  printf '#!/bin/sh\nexport CCACHE_CONFIGPATH="${CCACHE_CONFIGPATH:-%s}"\nexport CCACHE_BASEDIR="%s"\nexport CCACHE_NOHASHDIR=true\nexec "%s" clang "$@"\n' "$conf" "$basedir" "$ccache" >"$dir/clang"
  printf '#!/bin/sh\nexport CCACHE_CONFIGPATH="${CCACHE_CONFIGPATH:-%s}"\nexport CCACHE_BASEDIR="%s"\nexport CCACHE_NOHASHDIR=true\nexec "%s" clang++ "$@"\n' "$conf" "$basedir" "$ccache" >"$dir/clang++"
  chmod +x "$dir/clang" "$dir/clang++"
}

copy_app() {
  local src="$1" dst="$2"
  rm -rf "$dst"
  cp -cR "$src" "$dst" 2>/dev/null || cp -Rp "$src" "$dst"
}

shell_built=false
shell_key=""
start="$(date +%s)"

if [[ "$MODE" == eas-local ]]; then
  command -v fastlane >/dev/null || die "fastlane is not installed (brew install fastlane)"
  command -v pod >/dev/null || die "CocoaPods is not installed"
  export EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}"
  export EXPO_PRECOMPILED_FLAVOR="${EXPO_PRECOMPILED_FLAVOR:-release}"
  export EAS_LOCAL_BUILD_WORKINGDIR="${EAS_LOCAL_BUILD_WORKINGDIR:-$ROOT/.context/eas-local-build}"
  export EXPO_METRO_CACHE_OUTPUT_DIR="$METRO_CACHE_BASE/eas-local-$profile"
  mkdir -p "$EAS_LOCAL_BUILD_WORKINGDIR" "$EXPO_METRO_CACHE_OUTPUT_DIR"
  if [[ "${USE_CCACHE:-0}" == 1 ]] && command -v ccache >/dev/null; then
    wrappers="$work/ccache-bin"
    ccache_wrappers "$wrappers" "$EAS_LOCAL_BUILD_WORKINGDIR"
    export PATH="$wrappers:$PATH"
    ccache -z >/dev/null
  fi
  message="${BUILD_MESSAGE:-$(git log -1 --format=%h) on GitHub}"
  eas build --local --platform ios --profile "$profile" --non-interactive --output "$ipa" --message "$message"
  [[ -s "$ipa" ]] || die "eas build --local made no IPA"
  if [[ "${USE_CCACHE:-0}" == 1 ]] && command -v ccache >/dev/null; then
    ccache -s || true
  fi
else
  config_json="$work/config.json"
  npx expo config --json --type public >"$config_json"
  owner="$(jq -r '.owner' "$config_json")"
  slug="$(jq -r '.slug' "$config_json")"
  project_id="$(jq -r '.extra.eas.projectId' "$config_json")"
  app_version="$(jq -r '.version' "$config_json")"
  bundle_id="$(jq -r '.ios.bundleIdentifier' "$config_json")"
  widget_bundle_id="${bundle_id}.widgets"

  shell_key="${IOS_DEVICE_SHELL_KEY:-$(node "$ROOT/scripts/ci/ios-device-cache-keys.mjs" shell-key --profile "$profile")}"
  SHELL_DIR="${IOS_DEVICE_SHELL_DIR:-$ROOT/.context/ios-device-shell/$profile/$shell_key}"

  if ls -d "$SHELL_DIR"/*.app >/dev/null 2>&1 && [[ -x "$SHELL_DIR/hermesc" ]]; then
    step "Reusing unsigned native device shell $shell_key"
  else
    shell_built=true
    command -v pod >/dev/null || die "CocoaPods is not installed"
    export EXPO_USE_PRECOMPILED_MODULES="${EXPO_USE_PRECOMPILED_MODULES:-1}"
    export EXPO_PRECOMPILED_FLAVOR="${EXPO_PRECOMPILED_FLAVOR:-release}"

    if [[ "$profile" == production && -n "${HOG_PERSONAL_API_KEY:-}" ]] && ! command -v hog >/dev/null; then
      step "Installing hog@1.1.1 for PostHog dSYM uploads"
      npm install -g hog@1.1.1 --no-audit --no-fund
    fi

    step "Generating iOS project (precompiled Expo modules: $EXPO_USE_PRECOMPILED_MODULES, flavor: $EXPO_PRECOMPILED_FLAVOR)"
    jsi_cache="${IOS_DEVICE_JSI_CACHE:-$ROOT/.context/ios-device-jsi}"
    jsi_apple_dir="$(cd "$MOBILE" && node -e "const path = require('node:path'); try { const expoDir = path.dirname(require.resolve('expo/package.json')); const coreDir = path.dirname(require.resolve('expo-modules-core/package.json', { paths: [expoDir] })); console.log(path.join(path.dirname(require.resolve('expo-modules-jsi/package.json', { paths: [expoDir, coreDir] })), 'apple')); } catch {}" 2>/dev/null || true)"
    if [[ -n "$jsi_apple_dir" && -d "$jsi_cache/ExpoModulesJSI.xcframework" ]]; then
      mkdir -p "$jsi_apple_dir/Products"
      copy_app "$jsi_cache/ExpoModulesJSI.xcframework" "$jsi_apple_dir/Products/ExpoModulesJSI.xcframework"
    fi
    (cd "$MOBILE" && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo prebuild --platform ios)

    cc_args=()
    if [[ "${USE_CCACHE:-0}" == 1 ]] && command -v ccache >/dev/null; then
      wrappers="$work/ccache-bin"
      ccache_wrappers "$wrappers" "$ROOT"
      cc_args=(CC="$wrappers/clang" CXX="$wrappers/clang++")
      ccache -z >/dev/null
      step "Compiling C, C++ and Objective-C through ccache ($(ccache -k cache_dir))"
    fi

    derived_data="${IOS_DEVICE_DERIVED_DATA:-$ROOT/.context/ios-device-derived-data/$profile}"
    spm_dir="${IOS_DEVICE_SPM_DIR:-$ROOT/.context/ios-device-spm}"
    mkdir -p "$derived_data" "$spm_dir"

    cd "$MOBILE/ios"
    workspace="$(ls -d ./*.xcworkspace 2>/dev/null | head -1)"
    [[ -n "$workspace" ]] || die "expo prebuild made no Xcode workspace"
    workspace="${workspace#./}"
    scheme="${workspace%.xcworkspace}"
    build_log="$OUT/xcodebuild-$profile.log"

    step "Building unsigned device shell $scheme (arm64 iphoneos). Log: $build_log"
    SKIP_BUNDLING=1 \
    xcodebuild \
      -workspace "$workspace" \
      -scheme "$scheme" \
      -configuration Release \
      -sdk iphoneos \
      -destination 'generic/platform=iOS' \
      -derivedDataPath "$derived_data" \
      -clonedSourcePackagesDirPath "$spm_dir" \
      -showBuildTimingSummary \
      ARCHS=arm64 \
      ONLY_ACTIVE_ARCH=NO \
      CODE_SIGNING_ALLOWED=NO \
      CODE_SIGNING_REQUIRED=NO \
      CODE_SIGN_IDENTITY="" \
      PROVISIONING_PROFILE_SPECIFIER="" \
      CLANG_ENABLE_EXPLICIT_MODULES=NO \
      ENABLE_DEBUG_DYLIB=NO \
      ENABLE_PREVIEWS=NO \
      DEPLOYMENT_POSTPROCESSING=YES \
      STRIP_INSTALLED_PRODUCT=YES \
      ${cc_args[@]+"${cc_args[@]}"} \
      >"$build_log" 2>&1 || {
        grep -nE "error:|Error:|@build-script-error|BUILD FAILED" -A8 "$build_log" | head -150
        die "xcodebuild failed (see $build_log)"
      }
    sed -n '/Build Timing Summary/,$p' "$build_log" | grep -E "seconds|BUILD" | sort -t'|' -k2 -rn | head -15 || true
    tail -3 "$build_log"
    if [[ ${#cc_args[@]} -gt 0 ]]; then
      ccache -s || true
    fi

    built_app="$(ls -d "$derived_data/Build/Products/Release-iphoneos/"*.app 2>/dev/null | head -1)"
    [[ -d "$built_app" ]] || die "xcodebuild produced no .app in $derived_data/Build/Products/Release-iphoneos"

    rm -rf "$SHELL_DIR"
    mkdir -p "$SHELL_DIR/entitlements"
    copy_app "$built_app" "$SHELL_DIR/$(basename "$built_app")"
    cp "$(find_hermesc)" "$SHELL_DIR/hermesc"
    chmod +x "$SHELL_DIR/hermesc"

    main_ent="$MOBILE/ios/$scheme/$scheme.entitlements"
    if [[ -f "$main_ent" ]]; then
      cp "$main_ent" "$SHELL_DIR/entitlements/main.entitlements"
    fi
    widgets_ent="$MOBILE/ios/ExpoWidgetsTarget/ExpoWidgetsTarget.entitlements"
    if [[ -f "$widgets_ent" ]]; then
      cp "$widgets_ent" "$SHELL_DIR/entitlements/widgets.entitlements"
    fi

    if [[ -n "$jsi_apple_dir" && -d "$jsi_apple_dir/Products/ExpoModulesJSI.xcframework" ]]; then
      mkdir -p "$jsi_cache"
      copy_app "$jsi_apple_dir/Products/ExpoModulesJSI.xcframework" "$jsi_cache/ExpoModulesJSI.xcframework"
    fi

    rm -rf "$derived_data/Logs" "$derived_data/Index.noindex" "$derived_data/Build/Products/Release-iphoneos/"*.app "$derived_data/Build/Products/Release-iphoneos/"*.dSYM
    cd "$MOBILE"
  fi

  creds_dir="$work/creds"
  step "Fetching EAS $profile signing credentials and environment variables"
  node "$ROOT/scripts/ci/ios-eas-creds.mjs" fetch \
    --profile "$profile" \
    --out "$creds_dir" \
    --owner "$owner" \
    --slug "$slug" \
    --project-id "$project_id" \
    --main-bundle "$bundle_id" \
    --widget-bundle "$widget_bundle_id"

  if [[ "$profile" == preview ]]; then
    resolved_runtime="${FINGERPRINT:-}"
    if [[ -z "$resolved_runtime" ]]; then
      resolved_runtime="$(npx expo-updates fingerprint:generate --platform ios | jq -r '.hash')"
    fi
    [[ -n "$resolved_runtime" && "$resolved_runtime" != null ]] || die "could not resolve preview fingerprint"
  else
    resolved_runtime="$app_version"
  fi

  next_build_number="$(node "$ROOT/scripts/ci/ios-eas-creds.mjs" bump-build-number \
    --project-id "$project_id" \
    --bundle "$bundle_id" \
    --version "$app_version" \
    --runtime "$resolved_runtime")"
  [[ -n "$next_build_number" ]] || die "failed to increment remote buildNumber on EAS"

  shell_app="$(ls -d "$SHELL_DIR"/*.app | head -1)"
  staged_app="$work/staged/$(basename "$shell_app")"
  mkdir -p "$work/staged"
  copy_app "$shell_app" "$staged_app"

  env_hash="$(shasum "$creds_dir/env.json" | cut -c1-12)"
  export EXPO_METRO_CACHE_OUTPUT_DIR="$METRO_CACHE_BASE/$profile-$env_hash"
  mkdir -p "$EXPO_METRO_CACHE_OUTPUT_DIR"

  swap_args=(
    "$MOBILE"
    "$staged_app"
    "$SHELL_DIR/hermesc"
  )
  if [[ "$profile" == production ]]; then
    swap_args+=(-O --minify --runtime-version "$resolved_runtime")
    if [[ -n "${HOG_PERSONAL_API_KEY:-}" ]]; then
      swap_args+=(--sourcemap-out "$work/sourcemaps")
    fi
  else
    swap_args+=(-Og --fingerprint "$resolved_runtime")
  fi
  swap_args+=(
    --env-file "$creds_dir/env.json"
    --short-version "$app_version"
    --build-number "$next_build_number"
  )

  step "Bundling JS, Hermes bytecode and metadata into $(basename "$staged_app")"
  node "$ROOT/scripts/qa/ios-bundle-swap.mjs" "${swap_args[@]}"

  if [[ "$profile" == production && -n "${HOG_PERSONAL_API_KEY:-}" && -f "$work/sourcemaps/main.jsbundle.hbc.map" ]]; then
    step "Uploading Hermes source map to PostHog"
    npx -y hog@1.1.1 error-tracking upload "$work/sourcemaps" --kind hermes --skip-on-conflict
  fi

  step "Signing and packing $ipa"
  "$ROOT/scripts/ci/ios-device-sign.sh" \
    --app "$staged_app" \
    --creds "$creds_dir" \
    --entitlements-dir "$SHELL_DIR/entitlements" \
    --out "$ipa"
fi

elapsed="$(( $(date +%s) - start ))"
echo "Built $ipa in ${elapsed}s ($(( elapsed / 60 ))m $(( elapsed % 60 ))s)"

plist="$work/verify"
mkdir -p "$plist"
unzip -q -o "$ipa" 'Payload/*.app/Expo.plist' 'Payload/*.app/Info.plist' 'Payload/*.app/EXUpdates.bundle/*' 'Payload/*.app/PlugIns/ExpoWidgetsTarget.appex/Info.plist' -d "$plist" 2>/dev/null || \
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

debug_dylibs="$(unzip -Z1 "$ipa" | grep -E '(\.debug\.dylib|/__preview\.dylib)$' || true)"
[[ -z "$debug_dylibs" ]] || die "the IPA has Xcode preview debug libraries, which only Debug builds should have: $debug_dylibs"

widget_plist="$(echo "$plist"/Payload/*.app/PlugIns/ExpoWidgetsTarget.appex/Info.plist)"
if [[ -f "$widget_plist" ]]; then
  widget_build="$(plutil -extract CFBundleVersion raw "$widget_plist")"
  [[ "$widget_build" == "$build_number" ]] || die "ExpoWidgetsTarget CFBundleVersion ($widget_build) does not match app ($build_number)"
fi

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
    echo "shell-built=$shell_built"
    echo "shell-key=$shell_key"
  } >>"$GITHUB_OUTPUT"
fi
