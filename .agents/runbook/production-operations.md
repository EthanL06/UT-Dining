# Production operations

Every prod write, deploy or send needs Ethan's OK for that step.

## Prod data changes

1. Dev first: `pnpm -s admin <group> <command> --dev`, check it in the app or dashboard.
2. `--prod --dry-run`, paste the full before and after to Ethan, wait for his OK, then `--prod --confirm-prod yrmylgizphirqqkzgbth` and re-read with `--prod --json`.
- Many commands: one per line in a plan file, then `make data-change PLAN=<file> TARGET=dev` (backs up, dry-runs), `APPLY=1` to run. Prod: `TARGET=prod` dry run to Ethan, then `TARGET=prod APPLY=1 CONFIRM=yrmylgizphirqqkzgbth`. Pushes are refused in a plan.
- If the `SUPABASE_PROD_*` variables are missing, say so; never look for keys elsewhere.

## Pushes

- A send without `--device` reaches every phone. Test on prod only with `pnpm -s admin notifications send ... --device <id> --send` (the id is the small text under the version in Settings).
- Favorite Alerts, per project once: deploy `favorite-alerts`, then Ethan creates Vault secrets `favorite_alerts_url` and `favorite_alerts_key`. Check a run without sending: `curl -X POST <url> -H "Authorization: Bearer $SUPABASE_DEV_SERVICE_KEY" -d '{"dry_run":true}'`. Without `dry_run` it really sends.

## Edge functions

- Prod: Actions > "Deploy edge functions" (`functions-deploy.yml`) on `main` with the names separated by spaces. It deploys what `main` has. Dev: `supabase functions deploy <name> --project-ref bdnlfwyfgvaployvrivk`.
- `admin-tools` and `crowd-sync` read secrets Ethan sets per project with `supabase secrets set`: `ADMIN_GITHUB_TOKEN`, `ADMIN_POSTHOG_API_KEY`, `ADMIN_POSTHOG_PROJECT_ID`, `ADMIN_EXPO_TOKEN`, `ADMIN_CLOUDFLARE_API_TOKEN`, `ADMIN_CLOUDFLARE_ZONE_ID`, `ADMIN_ASC_*`. A missing one shows "Not set up". Admin sign-in also needs `ut-dining-dev://admin-auth` or `ut-dining://admin-auth` in Authentication > URL Configuration.

## Scheduled scrapes

- Supabase pg_cron starts the scrapes (`private.dispatch_scheduled_scrape()`), because GitHub's `schedule` drops or delays runs by hours here. `menu-refresh.yml` rescrapes today hourly on GitHub's schedule.
- Vault: every secret a migration reads is in `supabase/vault-secrets.json`. `make vault` shows what dev lacks, `ARGS=--apply` fills what it can, `ARGS=--prod` lists prod's names. Values are never printed.
- `scraper_dispatch_token` (fine-grained, Actions read and write) is created by Ethan in the SQL editor. Never put `scraper.yml` in dev's Vault: it scrapes into prod.
- Check: `select * from cron.job_run_details order by start_time desc limit 5;` and `select status_code, content from net._http_response order by created desc limit 5;` (204 accepted, 401 or 403 a bad token).

## Feature switches

- Turn a feature off everywhere: `pnpm -s admin config set-switch <name> off` (`config switches` lists them). A new switch goes in `FEATURE_SWITCHES` in `packages/core/src/feature-switches.ts`, gated with `useFeatureEnabled` in the app and `private.feature_enabled('<name>')` on the server.
- `config set-update-message "<text>"` explains a raised required version (`config set-app-version`).

## Monitoring

- `make alerts ARGS=--dry-run`, `make digest` and `make release-health ARGS=--dry-run` print their reports locally. They need repo secrets Ethan sets: `SUPABASE_PROD_MONITOR_TOKEN`, `POSTHOG_PERSONAL_API_KEY`, `EXPO_TOKEN`, optional `VERCEL_TOKEN` and `CLOUDFLARE_ANALYTICS_TOKEN`. Supabase egress is only on its dashboard, never in the API.
- App errors: `make app-logs` prints the dev app's warnings and errors (`HOURS=`, `ARGS="--errors --grep <text>"`); ask for that instead of a phone screenshot.
- Name any new monitor's user agent so traffic charts can leave it out.

## Load tests

- Load test (dev) workflow only, `smoke` first. `peak` and `stress` need Ethan's OK each time, never on production.
