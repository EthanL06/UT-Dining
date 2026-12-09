# Production data changes

1. Do it on dev first: `pnpm -s admin <group> <command> --dev`, check the result in the app or dashboard.
2. Preview prod: same command with `--prod --dry-run`. Paste the full before/after output to Ethan.
3. Wait for his OK, then run it with `--prod --confirm-prod yrmylgizphirqqkzgbth`.
4. Re-read the rows (`--prod --json`) and confirm the change. The App Store app picks up location data on its next 6-hour refresh or pull to refresh; no release needed.
- Many commands: write them to a plan file, one admin command per line without the target flags (`locations set-hours "Wendy's" --days all --ranges 00:00-04:00,10:00-23:59`). `make data-change PLAN=<file> TARGET=dev` backs up the admin tables, then dry-runs every command; `APPLY=1` runs them and reads the tables back into `changes.md` (every changed field). For prod: `TARGET=prod` dry run, show Ethan the output, then after his OK `TARGET=prod APPLY=1 CONFIRM=yrmylgizphirqqkzgbth`. Backups and reports land in `.context/data-changes/<plan>/<time>-<target>/` (`before.json` is the rollback source). Push notifications are refused in a plan.
- Push notifications reach real phones on every target: show the exact title and body and get Ethan's OK before `--send`.
- Never test against prod. If the `SUPABASE_PROD_*` variables are missing, say so; don't look for keys elsewhere.
