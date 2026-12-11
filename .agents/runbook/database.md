# Database

## Database migrations

- Write: `make db-new NAME=<name>`, keep it backwards compatible, `make db-reset`, `make db-types`, `make db-check`. Never edit a migration already on `staging`. Never hand-edit `packages/supabase/src/database.types.ts`: without Docker, push and let CI commit the regenerated types, then pull.
- Dev (ref `bdnlfwyfgvaployvrivk`): standing permission to apply without asking. `make db-push-dev` lists what dev lacks, `ARGS=--apply` applies in order over the Management API (the cloud can't open a Postgres connection). It needs `SUPABASE_DEV_ACCESS_TOKEN` with database write access on the dev project only; `make doctor TASK=dev-migrations` says whether you have it. SQL already pasted into the dev SQL editor: check the schema, then `ARGS="--mark-applied <version>"`. `create index concurrently` or own transaction control: on Ethan's Mac with `supabase link --project-ref bdnlfwyfgvaployvrivk` and `supabase db push`.
- Prod (ref `yrmylgizphirqqkzgbth`): Ethan's OK for each change. Show him `supabase db push --dry-run` against the prod link, wait for his yes, apply in timestamp order, then check the app and dashboard load. Prod migrations go in before the code that needs them reaches `main`. A prod hotfix ahead of a promotion is pasted into the prod SQL editor and written to be re-runnable (`if not exists`, `create or replace`). Ethan's main clone is linked to prod: never `supabase db push` there.

## Database size and menu retention

- The free plan allows 500 MB, almost all menu history. `select pg_size_pretty(pg_database_size(current_database()))`.
- The scraper deletes menus older than the `MENU_RETENTION_DAYS` repo variable (`DEV_MENU_RETENTION_DAYS` for dev). The open data export is the archive: if it stops committing for about 80 days, unset the variable until it catches up.
- Deleted rows don't shrink the size. After a big prune, `VACUUM FULL nutrition, food_item, allergens, menu_category, menu;` outside meal times (prod with Ethan's OK).

## Production backups

- `db-backup.yml` makes one encrypted backup a Central day into the private R2 bucket `ut-dining-backups` and checks it restores. Run it by hand (`force` for a fresh one) before a risky prod change.
- Look inside one: download it, then `make db-backup ARGS="verify daily/<day>.tar.gz.age" AGE_KEY_FILE=<key file> KEEP=1` (restores into a throwaway database and prints its URL).
- Restore prod only with Ethan's OK, after backing up the broken state: `age -d -i <key> <file> | tar -xzf -`, then copy single rows from the throwaway database, or restore all into a new project with `psql --single-transaction -v ON_ERROR_STOP=1 -f roles.sql -f schema.sql -c 'SET session_replication_role = replica' -f data.sql -d <URL>`. Vault secrets, pg_cron jobs, edge functions and Auth settings are not in a backup.
- Secrets Ethan sets: `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, `SUPABASE_PROD_DB_URL` (Session pooler, password percent-encoded), variable `BACKUP_AGE_RECIPIENT`.

## Rate limits

- Most people are on UT Wi-Fi behind a few shared addresses, so never limit, block or count by IP. Limit per device ID or per account.
- The only per-IP limits are Supabase Auth's (Authentication > Rate Limits). Prod's anonymous sign-ins and token refreshes are raised far above the defaults, which would block a dorm; changing them is a prod change.
