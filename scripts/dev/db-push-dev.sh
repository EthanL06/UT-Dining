#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

DEV_REF="bdnlfwyfgvaployvrivk"
API="https://api.supabase.com/v1"
MIGRATIONS="supabase/migrations"
APPLY=false
MARK=()

usage() {
  printf '%s\n' \
    'Usage: scripts/dev/db-push-dev.sh [--apply] [--mark-applied <version> ...]' \
    '' \
    "Applies new migrations in $MIGRATIONS to the hosted DEV project ($DEV_REF) over HTTPS," \
    'through the Supabase Management API, so it works from cloud sessions that cannot open a' \
    'Postgres connection. Without --apply it only lists what it would apply.' \
    '' \
    'Needs SUPABASE_DEV_ACCESS_TOKEN: an access token of the Supabase account that owns the dev' \
    'project and not production. The script refuses a token that can see production.' \
    '' \
    '--mark-applied <version> records a migration as applied without running it, for SQL that was' \
    'already pasted into the dev SQL editor. Check the schema first. Repeat it for several.'
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY=true; shift ;;
    --dry-run) APPLY=false; shift ;;
    --mark-applied) MARK+=("${2:-}"); shift 2 ;;
    -h | --help) usage; exit 0 ;;
    *) usage >&2; exit 1 ;;
  esac
done

[[ -n "${SUPABASE_DEV_ACCESS_TOKEN:-}" ]] || die "SUPABASE_DEV_ACCESS_TOKEN is not set. Steps to add it: .agents/runbook/database.md, Database migrations."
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
probe="$(mktemp)"
printf 'create temp table ut_dining_write_probe (x int);\ndrop table ut_dining_write_probe;\n' >"$probe"
if query "$probe" >/dev/null 2>&1; then
  ok "token can write to the dev database"
elif [[ "$APPLY" == true || ${#MARK[@]} -gt 0 ]]; then
  rm -f "$probe"
  die "this token can only read the dev database. Make a new one with write access to the database (.agents/runbook/database.md)."
else
  warn "this token can only read the dev database, so --apply and --mark-applied will fail"
fi
rm -f "$probe"

step "Migrations"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
printf 'select version from supabase_migrations.schema_migrations order by version;\n' >"$tmp/applied.sql"
query "$tmp/applied.sql" | jq -r '.[].version' >"$tmp/remote.txt" || die "could not read the applied migrations."

record_sql() {
  printf "insert into supabase_migrations.schema_migrations (version, name, statements)\nvalues ('%s', '%s', array[\$ut_dining_migration\$" "$1" "$2"
  cat "$3"
  printf '$ut_dining_migration$]);\n'
}

check_name() {
  [[ "$1" =~ ^[0-9]+$ && "$2" =~ ^[a-z0-9_]+$ ]] || die "$1_$2 is not named <timestamp>_<snake_case>.sql"
  if grep -q 'ut_dining_migration' "$3"; then die "$1_$2 contains the quoting tag ut_dining_migration"; fi
}

if [[ ${#MARK[@]} -gt 0 ]]; then
  for version in "${MARK[@]}"; do
    [[ "$version" =~ ^[0-9]+$ ]] || die "--mark-applied needs a migration version, such as 20261205040000"
    matches=("$MIGRATIONS/${version}"_*.sql)
    [[ -f "${matches[0]}" ]] || die "no migration $version in $MIGRATIONS"
    file="${matches[0]}"
    base="$(basename "$file" .sql)"
    if grep -qx "$version" "$tmp/remote.txt"; then
      note "$base is already recorded on dev"
      continue
    fi
    check_name "$version" "${base#*_}" "$file"
    record_sql "$version" "${base#*_}" "$file" >"$tmp/mark.sql"
    query "$tmp/mark.sql" >/dev/null || die "could not record $base"
    echo "$version" >>"$tmp/remote.txt"
    ok "recorded $base as applied (not run)"
  done
fi

newest_remote="$(sort "$tmp/remote.txt" | tail -1)"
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
  check_name "$version" "$name" "$file"
  {
    cat "$file"
    printf '\n;\n'
    record_sql "$version" "$name" "$file"
  } >"$tmp/apply.sql"
  if query "$tmp/apply.sql" >/dev/null; then
    ok "$base"
  else
    die "$base failed. Later migrations were not applied. Run make db-push-dev to see where dev stands."
  fi
done
echo
echo "Applied ${#pending[@]} migration(s) to dev."
