#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
cd "$ROOT"

usage() {
  printf '%s\n' \
    'Usage: scripts/dev/db-backup.sh <command> [args]' \
    '' \
    '  dump <dir>        Dumps the database at DB_URL (default: local Supabase) into <dir>:' \
    '                    roles.sql, schema.sql, data.sql and manifest.json (rows per table).' \
    '  pack <dir> <file> Packs a dump into <file>, encrypted with age for AGE_RECIPIENT when set.' \
    '  verify <file|dir> Restores a dump into a throwaway Supabase Postgres and checks that every' \
    '                    table has the rows the dump holds and that places and menus are there.' \
    '                    KEEP=1 leaves the throwaway database running so you can look around.' \
    '' \
    'An encrypted backup (.tar.gz.age) needs AGE_KEY_FILE, the private key from age-keygen.' \
    'Never touches the shared local stack, hosted dev or production when verifying.'
}

dump() {
  local dir="$1" url="${DB_URL:-}"
  if [[ -z "$url" ]]; then
    read_local_status || die "set DB_URL, or start local Supabase with make db-up"
    url="$DB_URL"
  fi
  mkdir -p "$dir"
  step "Dumping $(sed -E 's#^[a-z]+://[^@]*@##; s#/.*$##' <<<"$url")"
  pnpm exec supabase db dump --db-url "$url" -f "$dir/roles.sql" --role-only
  pnpm exec supabase db dump --db-url "$url" -f "$dir/schema.sql"
  pnpm exec supabase db dump --db-url "$url" -f "$dir/data.sql" --use-copy --data-only \
    -x storage.buckets_vectors -x storage.vector_indexes
  manifest "$dir/data.sql" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"$dir/manifest.json"
  ok "dump is $(du -sh "$dir" | cut -f1): $(jq '.tables | length' "$dir/manifest.json") tables, $(jq '[.tables[]] | add // 0' "$dir/manifest.json") rows"
}

manifest() {
  awk -v created="$2" '
    /^COPY "[^"]+"\."[^"]+" .* FROM stdin;$/ {
      split($2, part, "\"")
      name = part[2] "." part[4]
      rows[name] = 0
      order[++n] = name
      inside = 1
      next
    }
    inside && $0 == "\\." { inside = 0; next }
    inside { rows[name]++ }
    END {
      printf "{\"created_at\":\"%s\",\"tables\":{", created
      for (i = 1; i <= n; i++) printf "%s\"%s\":%d", (i > 1 ? "," : ""), order[i], rows[order[i]]
      printf "}}\n"
    }
  ' "$1"
}

pack() {
  local dir="$1" file="$2"
  for part in roles.sql schema.sql data.sql manifest.json; do
    [[ -f "$dir/$part" ]] || die "$dir/$part is missing"
  done
  if [[ -n "${AGE_RECIPIENT:-}" ]]; then
    have age || die "age is not installed"
    tar -C "$dir" -czf - roles.sql schema.sql data.sql manifest.json | age -r "$AGE_RECIPIENT" -o "$file"
    ok "packed and encrypted $file ($(du -h "$file" | cut -f1))"
  else
    tar -C "$dir" -czf "$file" roles.sql schema.sql data.sql manifest.json
    warn "packed $file without encryption (AGE_RECIPIENT is not set)"
  fi
}

unpack() {
  local file="$1" dir="$2"
  mkdir -p "$dir"
  case "$file" in
    *.age)
      [[ -f "${AGE_KEY_FILE:-}" ]] || die "set AGE_KEY_FILE to the backup private key to open $file"
      age -d -i "$AGE_KEY_FILE" "$file" | tar -C "$dir" -xzf -
      ;;
    *) tar -C "$dir" -xzf "$file" ;;
  esac
}

managed_gaps() {
  awk '
    /^COPY "(auth|storage)"\."[^"]+" \(.*\) FROM stdin;$/ {
      split($2, part, "\"")
      table = "\"" part[2] "\".\"" part[4] "\""
      printf "create table if not exists %s ();\n", table
      columns = $0
      sub(/^[^(]*\(/, "", columns)
      sub(/\) FROM stdin;$/, "", columns)
      count = split(columns, column, ", ")
      for (i = 1; i <= count; i++) printf "alter table %s add column if not exists %s text;\n", table, column[i]
    }
  ' "$1"
}

restored_counts() {
  local url="$1" manifest_file="$2" tables
  tables="$(jq -r '.tables | keys[]' "$manifest_file")"
  local query="" name schema table
  for name in $tables; do
    schema="${name%%.*}"
    table="${name#*.}"
    query="$query union all select '$name', count(*) from \"$schema\".\"$table\""
  done
  psql "$url" -Atq -F ' ' -v ON_ERROR_STOP=1 -c "${query# union all }"
}

verify() {
  local source="$1" work dir url prefix="" candidate failed=0
  local project_id="ut-dining-restore" container="supabase_db_ut-dining-restore"
  work="$(mktemp -d)"
  if [[ -d "$source" ]]; then
    dir="$source"
  else
    [[ -f "$source" ]] || die "no backup at $source"
    dir="$work/dump"
    unpack "$source" "$dir"
  fi
  for part in roles.sql schema.sql data.sql manifest.json; do
    [[ -f "$dir/$part" ]] || die "the backup has no $part"
  done

  ensure_docker || die "Docker is not running"
  for candidate in 563 573 583 593; do
    if ! port_in_use "${candidate}22" && ! port_in_use "${candidate}20"; then
      prefix="$candidate"
      break
    fi
  done
  [[ -n "$prefix" ]] || die "no free port range for the throwaway database"

  if [[ "${KEEP:-}" != "1" ]]; then
    trap 'pnpm exec supabase stop --workdir "'"$work"'" --no-backup >/dev/null 2>&1 || true; rm -rf "'"$work"'"' EXIT
  fi

  mkdir -p "$work/supabase/migrations"
  sed -e "s/^project_id = .*/project_id = \"$project_id\"/" \
    -e "s/= 543\([0-9][0-9]\)$/= $prefix\1/" \
    supabase/config.toml >"$work/supabase/config.toml"

  step "Starting an empty throwaway Supabase Postgres"
  docker rm -f "$container" >/dev/null 2>&1 || true
  pnpm exec supabase db start --workdir "$work" >"$work/start.log" 2>&1 || {
    tail -30 "$work/start.log"
    die "the throwaway database did not start"
  }
  url="postgresql://supabase_admin:postgres@127.0.0.1:${prefix}22/postgres"
  ok "running on 127.0.0.1:${prefix}22"

  step "Restoring the backup from $(jq -r .created_at "$dir/manifest.json")"
  managed_gaps "$dir/data.sql" >"$work/managed-gaps.sql"
  if psql "$url" -q --single-transaction -v ON_ERROR_STOP=1 \
    -f "$dir/roles.sql" -f "$dir/schema.sql" -f "$work/managed-gaps.sql" \
    -c 'SET session_replication_role = replica' \
    -f "$dir/data.sql" >"$work/restore.log" 2>&1; then
    ok "roles, schema and data restored in one transaction"
  else
    grep -v '^SET$\|^$' "$work/restore.log" | tail -20
    bad "the backup does not restore"
    exit 1
  fi

  step "Comparing rows with the backup"
  local mismatched=0 total=0 name count expected
  while read -r name count; do
    expected="$(jq -r --arg name "$name" '.tables[$name]' "$dir/manifest.json")"
    total=$((total + count))
    if [[ "$count" != "$expected" ]]; then
      bad "$name has $count rows, the backup holds $expected"
      mismatched=1
    fi
  done < <(restored_counts "$url" "$dir/manifest.json")
  if [[ "$mismatched" -eq 0 ]]; then
    ok "all $(jq '.tables | length' "$dir/manifest.json") tables match ($total rows)"
  else
    failed=1
  fi

  local places menus newest
  places="$(psql "$url" -Atqc 'select count(*) from public.location')"
  menus="$(psql "$url" -Atqc 'select count(*) from public.menu')"
  newest="$(psql "$url" -Atqc 'select coalesce(max(date)::text, $$none$$) from public.menu')"
  if [[ "$places" -gt 0 && "$menus" -gt 0 ]]; then
    ok "$places places and $menus menus, newest menu $newest"
  else
    bad "the backup has $places places and $menus menus; production looks empty"
    failed=1
  fi

  if [[ "${KEEP:-}" == "1" ]]; then
    note "left running: psql $url"
    note "stop it with: pnpm exec supabase stop --workdir $work --no-backup"
  fi
  [[ "$failed" -eq 0 ]] || exit 1
  ok "backup restores cleanly"
}

case "${1:-}" in
  dump) [[ $# -eq 2 ]] || die "usage: db-backup.sh dump <dir>"; dump "$2" ;;
  pack) [[ $# -eq 3 ]] || die "usage: db-backup.sh pack <dir> <file>"; pack "$2" "$3" ;;
  verify) [[ $# -eq 2 ]] || die "usage: db-backup.sh verify <file|dir>"; verify "$2" ;;
  -h | --help | help | "") usage ;;
  *) usage; exit 1 ;;
esac
