#!/usr/bin/env bash
set -euo pipefail

usage() {
  printf '%s\n' \
    'Usage: scripts/ci/mobile-preview.sh staging | pr <number>' \
    '' \
    'Ships the dev app (UT Dining (Dev), dev Supabase) from CI with EAS.' \
    'If no dev build matches the iOS fingerprint (EAS cloud builds and GitHub builds uploaded with eas upload)' \
    'and none is running, it starts one (unless MOBILE_PREVIEW_BUILDS=0): on a GitHub macOS runner with' \
    'ios-build.yml, which costs no EAS build, or on EAS with IOS_BUILDER=eas.' \
    'A PR head that only merged staging waits for the next push instead (MOBILE_PREVIEW_BUILDS=force builds anyway).' \
    'Then it publishes the JS as a signed update to updates-dev.utdining.app (apps/updates):' \
    'to the staging channel, or to pr-<number> for a PR.' \
    'With a PR number and GH_TOKEN set, it posts or edits one PR comment with the links.' \
    '' \
    'Needs EXPO_TOKEN, OTA_PUBLISH_TOKEN_DEV and OTA_PRIVATE_KEY_DEV, and GH_TOKEN with actions: write to start a GitHub build.' \
    'Production builds and the production channel are never touched.'
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ACCOUNT_URL="https://expo.dev/accounts/ethanl06/projects/ut-dining"
UPDATES_URL="${OTA_URL:-https://updates-dev.utdining.app}"
PROFILE=preview
DEV_BUNDLE=com.ethanl06.ut-dining.dev
BUILDER="${IOS_BUILDER:-github}"
ENVIRONMENT=preview
MARKER='<!-- mobile-preview -->'

die() {
  printf 'mobile-preview: %s\n' "$*" >&2
  exit 1
}

mode="${1:-}"
pr=""
case "$mode" in
  staging) channel=staging ;;
  pr)
    pr="${2:-}"
    [[ "$pr" =~ ^[0-9]+$ ]] || die "pr needs a PR number"
    channel="pr-$pr"
    ;;
  -h | --help)
    usage
    exit 0
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac

[[ "$channel" != production ]] || die "refusing to publish to the production channel"
[[ -n "${EXPO_TOKEN:-}" ]] || die "EXPO_TOKEN is not set"
[[ -n "${OTA_PUBLISH_TOKEN_DEV:-}" ]] || die "OTA_PUBLISH_TOKEN_DEV is not set (make ota-setup ENV=dev)"
[[ -n "${OTA_PRIVATE_KEY_DEV:-}${OTA_PRIVATE_KEY_DEV_PATH:-}" ]] || die "OTA_PRIVATE_KEY_DEV is not set (make ota-setup ENV=dev)"

if [[ "${MOBILE_PREVIEW_FAST:-1}" != 0 ]] && command -v node >/dev/null && [[ -f "$ROOT/scripts/ci/mobile-preview-fast.mjs" ]]; then
  set +e
  node "$ROOT/scripts/ci/mobile-preview-fast.mjs" "$@"
  fast_rc=$?
  set -e
  if [[ "$fast_rc" -eq 0 ]]; then
    exit 0
  fi
  if [[ "$fast_rc" -ne 42 ]]; then
    exit "$fast_rc"
  fi
fi

if ! command -v eas >/dev/null; then
  eas_dir="${HOME}/.eas-cli"
  if [[ -x "$eas_dir/node_modules/.bin/eas" ]]; then
    export PATH="$eas_dir/node_modules/.bin:$PATH"
  else
    npm install --prefix "$eas_dir" --no-audit --no-fund "eas-cli@${EAS_CLI_VERSION:-27.11.0}" >&2
    export PATH="$eas_dir/node_modules/.bin:$PATH"
  fi
fi
command -v eas >/dev/null || die "eas-cli is not installed"
command -v jq >/dev/null || die "jq is not installed"

cd "$ROOT/apps/mobile"
export APP_VARIANT=preview
export DEV_UPDATES=1

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
npx expo config --json --type public >"$work/config.json"
config="$(cat "$work/config.json")"
bundle="$(jq -r '.ios.bundleIdentifier' <<<"$config")"
policy="$(jq -r '.runtimeVersion.policy // empty' <<<"$config")"
[[ "$bundle" == "$DEV_BUNDLE" ]] || die "preview resolved to bundle $bundle, expected the dev bundle"
[[ "$policy" == fingerprint ]] || die "preview runtime policy is '$policy', expected fingerprint"
[[ "$(jq -r '.updates.enabled' <<<"$config")" == true ]] || die "preview resolved with updates off"

sha="$(git rev-parse --short HEAD)"
fingerprint="$(npx expo-updates fingerprint:generate --platform ios | jq -r '.hash')"
[[ -n "$fingerprint" && "$fingerprint" != null ]] || die "could not compute the iOS fingerprint"
echo "iOS fingerprint: $fingerprint"

update_message="${pr:+PR #$pr: }$(git log -1 --format=%s | cut -c1-80) ($sha)"
"$ROOT/apps/updates/scripts/publish.sh" "$channel" --message "$update_message" --config "$work/config.json" --runtime-version "$fingerprint" >"$work/published.json" &
publish_pid=$!

builds="$(eas build:list --platform ios --fingerprint-hash "$fingerprint" --limit 20 --json --non-interactive)"
build="$(jq -c --arg bundle "$DEV_BUNDLE" '[.[] | select(.distribution == "INTERNAL" and (.appIdentifier // $bundle) == $bundle and (.status == "FINISHED" or .status == "IN_PROGRESS" or .status == "IN_QUEUE" or .status == "NEW"))] | sort_by(.status != "FINISHED") | first // empty' <<<"$builds")"
run_url=""
if [[ -z "$build" && -n "${GH_TOKEN:-}" && -n "${GITHUB_REPOSITORY:-}" ]]; then
  run_url="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ios-build.yml/runs?per_page=30" \
    --jq "[.workflow_runs[] | select((.status != \"completed\") and (.display_title | contains(\"$fingerprint\")))][0].html_url // empty" 2>/dev/null || true)"
fi

staging_merge() {
  [[ "$(git cat-file -p HEAD | grep -c '^parent ')" -gt 1 ]] &&
    git log -1 --format=%s | grep -qE "^Merge (remote-tracking )?branch '(origin/)?staging'"
}

build_state=existing
if [[ -z "$build" ]]; then
  if [[ "${MOBILE_PREVIEW_BUILDS:-1}" == 0 ]]; then
    build_state=skipped
  elif [[ "$mode" == pr && "${MOBILE_PREVIEW_BUILDS:-1}" != force ]] && staging_merge; then
    build_state=deferred
  else
    message="${pr:+PR #$pr }${sha} ${channel}"
    if [[ "$BUILDER" == github ]]; then
      if [[ -n "$run_url" ]]; then
        build_state=running
      elif gh workflow run ios-build.yml --repo "$GITHUB_REPOSITORY" --ref staging \
        -f profile=preview -f ref="$(git rev-parse HEAD)" -f fingerprint="$fingerprint" -f pr="$pr"; then
        build_state=started
        sleep 5
        run_url="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ios-build.yml/runs?event=workflow_dispatch&per_page=5" --jq '.workflow_runs[0].html_url // empty' || true)"
      else
        build_state=failed
        echo "::warning::Could not start a dev build on GitHub (see the gh output above). The update still publishes."
      fi
    elif build="$(eas build --platform ios --profile "$PROFILE" --non-interactive --no-wait --json --message "$message" | jq -c 'first')" && [[ -n "$build" && "$build" != null ]]; then
      build_state=started
    else
      build=""
      build_state=failed
      echo "::warning::Could not start a dev build (see the eas build output above). The update still publishes."
    fi
  fi
fi

build_id="$(jq -r '.id // empty' <<<"${build:-{\}}")"
build_status="$(jq -r '.status // empty' <<<"${build:-{\}}")"
build_url="${build_id:+$ACCOUNT_URL/builds/$build_id}"
build_url="${build_url:-$run_url}"

wait "$publish_pid" || die "OTA publish failed"
published="$(cat "$work/published.json")"
runtime="$(jq -r '.runtimeVersion' <<<"$published")"
[[ "$runtime" == "$fingerprint" ]] || die "update runtime $runtime does not match fingerprint $fingerprint"
echo "Published update $(jq -r '.id' <<<"$published") ($(jq -r '.uploaded' <<<"$published") new files)"
update_url="$UPDATES_URL/channels/$channel"

qr_url=""
if [[ "$mode" == pr && -n "${SUPABASE_DEV_URL:-}" && -n "${SUPABASE_DEV_SERVICE_KEY:-}" ]]; then
  qr_url="$(PREVIEW_TITLE="${PR_TITLE:-PR #$pr}" PREVIEW_SHA="$sha" PREVIEW_RUNTIME="$fingerprint" \
    PREVIEW_BUILD_URL="$build_url" PREVIEW_UPDATE_URL="$update_url" \
    "$ROOT/scripts/ci/preview-index.sh" add "$pr")" ||
    echo "::warning::Could not update the QA menu's PR preview list. See scripts/ci/preview-index.sh output above."
fi

case "$build_state" in
  existing)
    if [[ "$build_status" == FINISHED ]]; then
      build_line="Native code matches an existing dev build ([install page]($build_url)), so this change ships as an OTA update."
    else
      build_line="A dev build for this native code is already running ([build page]($build_url)). Install it once it finishes."
    fi
    ;;
  started)
    if [[ "$BUILDER" == github ]]; then
      build_line="Native code changed, so a new dev build started on GitHub ([run]($build_url)). It takes about 45 minutes and doesn't use an EAS build. This PR gets a comment with the install link when it's ready; then the OTA update below applies."
    else
      build_line="Native code changed, so a new dev build started ([build page]($build_url)). It takes about 6 minutes, longer if another build is queued. Open that page on your iPhone to install it, then the OTA update below applies."
    fi
    ;;
  running) build_line="A dev build for this native code is already running on GitHub ([run]($build_url)). Install it from the link it posts when it finishes." ;;
  failed) build_line="Native code changed, but a new dev build could not start. The update below needs a dev build made from this commit; see the run log." ;;
  skipped) build_line="Native code changed, but builds are off for this run, so nothing new is installable until someone builds it." ;;
  deferred) build_line="This PR needs a new dev build now that staging is merged in. To save EAS builds, one starts with the next push to this PR, or add the \`dev-build\` label to start it now." ;;
esac

if [[ "$mode" == pr ]]; then
  howto="In **UT Dining (Dev)**, open Settings > Developer > QA Menu and tap this PR under **PR Previews**, or scan the code below with the iPhone camera (it opens \`ut-dining-dev://preview/$pr\`). **Back to Staging** returns to the staging channel."
  if [[ -n "$qr_url" ]]; then
    howto="$howto

<img src=\"$qr_url\" width=\"180\" alt=\"QR code that opens PR $pr in UT Dining (Dev)\">"
  fi
else
  howto="UT Dining (Dev) on the staging channel downloads it at the next launch and runs it on the launch after that, or right away from QA Menu > **Check for Update**."
fi

body="$MARKER
**Mobile preview**

$build_line

OTA update for \`$sha\` on channel \`$channel\`: [update page]($update_url)
$howto

Fingerprint \`${fingerprint:0:12}\` · dev Supabase · iOS only"

printf '%s\n' "$body"

if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  printf '%s\n' "$body" >>"$GITHUB_STEP_SUMMARY"
fi

if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  {
    echo "fingerprint=$fingerprint"
    echo "build-state=$build_state"
    echo "build-url=$build_url"
    echo "update-url=$update_url"
    echo "channel=$channel"
  } >>"$GITHUB_OUTPUT"
fi

if [[ "$mode" == pr && -n "${GH_TOKEN:-}" && -n "${GITHUB_REPOSITORY:-}" ]]; then
  existing="$(gh api "repos/$GITHUB_REPOSITORY/issues/$pr/comments" --paginate --jq ".[] | select(.body | startswith(\"$MARKER\")) | .id" | head -1)"
  if [[ -n "$existing" ]]; then
    gh api -X PATCH "repos/$GITHUB_REPOSITORY/issues/comments/$existing" -f body="$body" >/dev/null
  else
    gh api -X POST "repos/$GITHUB_REPOSITORY/issues/$pr/comments" -f body="$body" >/dev/null
  fi
fi
