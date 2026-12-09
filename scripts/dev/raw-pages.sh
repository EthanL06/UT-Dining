#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

BUCKET="${RAW_PAGES_BUCKET:-ut-dining-backups}"
PREFIX="foodpro"

usage() {
  printf '%s\n' \
    'Usage: scripts/dev/raw-pages.sh <command> [args]' \
    '' \
    '  upload <dir> <label>  Packs a run saved with SAVE_RAW_PAGES=true (apps/scraper/data/raw)' \
    '                        and uploads it as foodpro/YYYY/MM/DD/<HHMMSS>-<label>.tar.xz.' \
    '  list [YYYY-MM-DD]     Lists the saved runs, all of them or one Central day.' \
    '  get <key> <dir>       Downloads a saved run and unpacks it into <dir>.' \
    '  replay <key>          Downloads a saved run and parses it again with the current scraper.' \
    '                        Writes apps/scraper/data/*.json; never uploads.' \
    '' \
    'Needs the aws CLI, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY for the R2 bucket' \
    "($BUCKET), and R2_ENDPOINT or CLOUDFLARE_ACCOUNT_ID."
}

r2() {
  have aws || die "install the aws CLI first"
  [[ -n "${AWS_ACCESS_KEY_ID:-}" && -n "${AWS_SECRET_ACCESS_KEY:-}" ]] ||
    die "set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY (the R2 backup token)"
  local endpoint="${R2_ENDPOINT:-}"
  if [[ -z "$endpoint" ]]; then
    [[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]] || die "set R2_ENDPOINT or CLOUDFLARE_ACCOUNT_ID"
    endpoint="https://$CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com"
  fi
  AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required \
    AWS_RESPONSE_CHECKSUM_VALIDATION=when_required aws --endpoint-url "$endpoint" "$@"
}

upload() {
  local dir="$1" label="$2"
  [[ -f "$dir/manifest.json" ]] || die "$dir has no manifest.json; run the scraper with SAVE_RAW_PAGES=true"
  local key archive
  key="$PREFIX/$(TZ=America/Chicago date +%Y/%m/%d/%H%M%S)-$label.tar.xz"
  archive="$(mktemp -d)/run.tar.xz"
  tar -C "$dir" -cJf "$archive" .
  r2 s3 cp --only-show-errors "$archive" "s3://$BUCKET/$key"
  ok "uploaded $key ($(du -h "$archive" | cut -f1), $(jq '.pages | length' "$dir/manifest.json") pages)"
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf 'Saved the FoodPro pages to `%s/%s` (%s).\n' "$BUCKET" "$key" "$(du -h "$archive" | cut -f1)" >>"$GITHUB_STEP_SUMMARY"
  fi
}

list() {
  local day="${1:-}" path="$PREFIX/"
  [[ -n "$day" ]] && path="$PREFIX/${day//-//}/"
  r2 s3 ls --recursive "s3://$BUCKET/$path" | awk '{ printf "%s  %8s  %s\n", $1" "$2, $3, $4 }'
}

get() {
  local key="$1" dir="$2"
  mkdir -p "$dir"
  local archive
  archive="$(mktemp -d)/run.tar.xz"
  r2 s3 cp --only-show-errors "s3://$BUCKET/$key" "$archive"
  tar -C "$dir" -xJf "$archive"
  ok "unpacked $key into $dir"
}

replay() {
  local key="$1" dir
  dir="$(mktemp -d)"
  get "$key" "$dir"
  pnpm --filter @ut-dining/scraper replay "$dir"
}

case "${1:-}" in
  upload) [[ $# -eq 3 ]] || { usage; exit 1; }; upload "$2" "$3" ;;
  list) list "${2:-}" ;;
  get) [[ $# -eq 3 ]] || { usage; exit 1; }; get "$2" "$3" ;;
  replay) [[ $# -eq 2 ]] || { usage; exit 1; }; replay "$2" ;;
  *) usage; [[ "${1:-}" =~ ^(-h|--help|help)$ ]] || exit 1 ;;
esac
