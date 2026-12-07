#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

DEV_REF="bdnlfwyfgvaployvrivk"
API="https://api.supabase.com/v1"
MIGRATIONS="supabase/migrations"
APPLY=false

usage() {
  printf '%s\n' \
    'Usage: scripts/dev/db-push-dev.sh [--apply]' \
    '' \
    "Applies new migrations in $MIGRATIONS to the hosted DEV project ($DEV_REF) over HTTPS," \
    'through the Supabase Management API, so it works from cloud sessions that cannot open a' \
    'Postgres connection. Without --apply it only lists what it would apply.' \
    '' \
    'Needs SUPABASE_DEV_ACCESS_TOKEN: an access token of the Supabase account that owns the dev' \
    'project and not production. The script refuses a token that can see production.'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY=true; shift ;;
    --dry-run) APPLY=false; shift ;;
    -h | --help) usage; exit 0 ;;
    *) usage >&2; exit 1 ;;
  esac
done

[[ -n "${SUPABASE_DEV_ACCESS_TOKEN:-}" ]] || die "SUPABASE_DEV_ACCESS_TOKEN is not set. Steps to add it: .agents/runbook.md, Database migrations."
have jq || die "jq is not installed."

api() {
  local method="$1" path="$2" body="${3:-}" out status
  out="$(mktemp)"
  if [[ -n "$body" ]]; then
    status="$(curl -sS -o "$out" -w '%{http_code}' -X "$method" "$API$path" \
      -H "Authorization: Bearer $SUPABASE_DEV_ACCESS_TOKEN" -H 'Content-Type: application/json' \
      --data-binary @"$body")"
  else
    status="$(curl -sS -o "$out" -w '%{http_code}' -X "$method" "$API$path" \
      -H "Authorization: Bearer $SUPABASE_DEV_ACCESS_TOKEN")"
  fi
  if [[ "$status" != 2* ]]; then
    bad "$method $path answered $status: $(head -c 600 "$out")" >&2
    rm -f "$out"
    return 1
  fi
  cat "$out"
  rm -f "$out"
}

query() {
  local sql_file="$1" body code=0
  body="$(mktemp)"
  jq -Rs '{query: .}' "$sql_file" >"$body"
  api POST "/projects/$DEV_REF/database/query" "$body" || code=$?
  rm -f "$body"
  return "$code"
}

step "Token"
projects="$(api GET /projects)" || die "the token was refused. Check SUPABASE_DEV_ACCESS_TOKEN."
if jq -e --arg ref "$PROD_REF" 'any(.[]; .id == $ref or .ref == $ref)' <<<"$projects" >/dev/null; then
  die "this token can reach PRODUCTION ($PROD_REF). Use a token of the account that only owns dev."
fi
jq -e --arg ref "$DEV_REF" 'any(.[]; .id == $ref or .ref == $ref)' <<<"$projects" >/dev/null ||
  die "this token cannot see the dev project $DEV_REF."
ok "token sees dev ($DEV_REF) and not production"

step "Migrations"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
printf 'select version from supabase_migrations.schema_migrations order by version;\n' >"$tmp/applied.sql"
query "$tmp/applied.sql" | jq -r '.[].version' >"$tmp/remote.txt" || die "could not read the applied migrations."

newest_remote="$(tail -1 "$tmp/remote.txt")"
pending=()
for file in "$MIGRATIONS"/*.sql; do
  base="$(basename "$file" .sql)"
  version="${base%%_*}"
  grep -qx "$version" "$tmp/remote.txt" || pending+=("$file")
done

local_versions="$(for f in "$MIGRATIONS"/*.sql; do b="$(basename "$f" .sql)"; echo "${b%%_*}"; done)"
while read -r version; do
  [[ -z "$version" ]] && continue
  grep -qx "$version" <<<"$local_versions" ||
    note "dev has $version, which this checkout does not (another branch applied it)"
done <"$tmp/remote.txt"

if [[ ${#pending[@]} -eq 0 ]]; then
  ok "dev is up to date ($(wc -l <"$tmp/remote.txt" | tr -d ' ') migrations applied)"
  exit 0
fi

for file in "${pending[@]}"; do
  base="$(basename "$file" .sql)"
  if [[ -n "$newest_remote" && "${base%%_*}" < "$newest_remote" ]]; then
    warn "$base sorts before dev's newest ($newest_remote); it will still be applied"
  else
    note "pending: $base"
  fi
done

if [[ "$APPLY" != true ]]; then
  echo
  echo "Dry run. Apply these ${#pending[@]} migration(s) to dev with: make db-push-dev ARGS=--apply"
  exit 0
fi

step "Applying to dev"
for file in "${pending[@]}"; do
  base="$(basename "$file" .sql)"
  version="${base%%_*}"
  name="${base#*_}"
  [[ "$version" =~ ^[0-9]+$ && "$name" =~ ^[a-z0-9_]+$ ]] || die "$base is not named <timestamp>_<snake_case>.sql"
  if grep -q 'ut_dining_migration' "$file"; then die "$base contains the quoting tag ut_dining_migration"; fi
  {
    cat "$file"
    printf '\n;\ninsert into supabase_migrations.schema_migrations (version, name, statements)\n'
    printf "values ('%s', '%s', array[\$ut_dining_migration\$" "$version" "$name"
    cat "$file"
    printf '$ut_dining_migration$]);\n'
  } >"$tmp/apply.sql"
  if query "$tmp/apply.sql" >/dev/null; then
    ok "$base"
  else
    die "$base failed. Later migrations were not applied. Run make db-push-dev to see where dev stands."
  fi
done
echo
echo "Applied ${#pending[@]} migration(s) to dev."
