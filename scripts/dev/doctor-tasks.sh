#!/usr/bin/env bash

TASKS="github dev-data dev-vault dev-migrations local-db ios eas prod-read prod-ops analytics"

task_summary() {
  case "$1" in
    github) echo "GitHub reads and writes (gh api, PRs, workflow runs)" ;;
    dev-data) echo "Dev data with the CLI (pnpm -s admin --dev)" ;;
    dev-vault) echo "Vault secrets the dev scheduled jobs need (make vault)" ;;
    dev-migrations) echo "Apply migrations to hosted dev (make db-push-dev)" ;;
    local-db) echo "Local Supabase (make db-fresh, db-types, db-check)" ;;
    ios) echo "iOS Simulator on this machine (make ios, make pr-screenshots)" ;;
    eas) echo "EAS builds and updates (npx eas-cli@latest)" ;;
    prod-read) echo "Read production data (pnpm -s admin --prod; writes need Ethan's OK)" ;;
    prod-ops) echo "Production logs, advisors and function deploys (Management API)" ;;
    analytics) echo "PostHog queries (read-only)" ;;
    *) return 1 ;;
  esac
}

in_cloud() { [[ "${CLAUDE_CODE_REMOTE:-}" == "true" ]]; }

add_var_hint() {
  if in_cloud; then
    echo "Ethan adds $1 in the cloud environment settings (Environment variables), then starts a new session. $2"
  else
    echo "export $1 in your shell profile. $2"
  fi
}

TASK_MISSING=()

need_var() {
  [[ -n "${!1:-}" ]] || TASK_MISSING+=("$1 is not set. $(add_var_hint "$1" "${2:-}")")
}

check_task() {
  TASK_MISSING=()
  TASK_FALLBACK=""
  case "$1" in
    github)
      if ! have gh; then
        TASK_MISSING+=("gh is not installed. Install it: brew install gh")
      elif ! gh api repos/EthanL06/UT-Dining --jq .name >/dev/null 2>&1; then
        if in_cloud; then
          TASK_MISSING+=("GitHub refused the session's token. Ethan connects GitHub at https://claude.ai/connect-github")
        else
          TASK_MISSING+=("gh is not signed in. Run: gh auth login")
        fi
      fi
      ;;
    dev-data)
      need_var SUPABASE_DEV_URL "The dev project's URL."
      need_var SUPABASE_DEV_SERVICE_KEY "The dev project's service role key."
      [[ "${SUPABASE_DEV_URL:-}" == *"$PROD_REF"* ]] && TASK_MISSING+=("SUPABASE_DEV_URL points at PRODUCTION. Fix the variable.")
      ;;
    dev-vault)
      need_var SUPABASE_DEV_ACCESS_TOKEN "A Supabase access token of the account that owns dev and not production."
      if [[ -n "${SUPABASE_DEV_ACCESS_TOKEN:-}" ]] && ! node scripts/dev/ops/vault.ts >/dev/null 2>&1; then
        TASK_MISSING+=("Dev is missing Vault secrets, so some scheduled jobs do nothing. make vault lists them; make vault ARGS=--apply fills what it can.")
      fi
      ;;
    dev-migrations)
      need_var SUPABASE_DEV_ACCESS_TOKEN "A Supabase access token of the account that owns dev and not production (supabase.com/dashboard/account/tokens)."
      have jq || TASK_MISSING+=("jq is not installed. Install it: brew install jq")
      TASK_FALLBACK="Without it: a Remote Control session on Ethan's Mac runs supabase db push against dev."
      ;;
    local-db)
      if ! have docker; then
        TASK_MISSING+=("Docker is not installed. Install Docker Desktop or OrbStack.")
      elif ! docker_ready; then
        TASK_MISSING+=("Docker is not running. make db-up starts it.")
      fi
      TASK_FALLBACK="Without it: CI runs db-check on every PR and commits regenerated database types; local tests can use --fixture-server."
      ;;
    ios)
      if ! is_mac; then
        TASK_MISSING+=("no iOS Simulator off macOS.")
      elif ! xcrun simctl help >/dev/null 2>&1; then
        TASK_MISSING+=("Xcode is not set up. Run: sudo xcode-select -s /Applications/Xcode.app")
      fi
      TASK_FALLBACK="Without it: make pr-screenshots PR=<n> [SCREENS=...] has CI take the screenshots and embed them."
      ;;
    eas)
      if [[ -z "${EXPO_TOKEN:-}" ]] && ! (cd apps/mobile && npx --no-install eas-cli whoami >/dev/null 2>&1); then
        TASK_MISSING+=("EXPO_TOKEN is not set and eas-cli is not signed in. $(add_var_hint EXPO_TOKEN "An Expo access token.")")
      fi
      ;;
    prod-read)
      need_var SUPABASE_PROD_URL "The production project's URL."
      need_var SUPABASE_PROD_SERVICE_KEY "The production service role key."
      ;;
    prod-ops)
      need_var SUPABASE_PROD_ACCESS_TOKEN "A Supabase access token of the production account."
      ;;
    analytics)
      need_var POSTHOG_PERSONAL_API_KEY "A read-only PostHog personal API key for project 193923."
      ;;
    *) return 2 ;;
  esac
}

report_task() {
  local name="$1" strict="$2" line
  check_task "$name"
  if [[ ${#TASK_MISSING[@]} -eq 0 ]]; then
    ok "$name: $(task_summary "$name")"
    return 0
  fi
  if [[ "$strict" == true ]]; then bad "$name: $(task_summary "$name")"; else warn "$name: $(task_summary "$name")"; fi
  for line in "${TASK_MISSING[@]}"; do note "    $line"; done
  [[ -n "$TASK_FALLBACK" ]] && note "    $TASK_FALLBACK"
  return 1
}
