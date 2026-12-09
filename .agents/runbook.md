# Runbook

Step-by-step flows that come up again and again, one file per topic in `.agents/runbook/`. `AGENTS.md` has the rules; these files have the order of operations. Open only the file for the task at hand.

## Keep these files current

These files are only useful while it matches reality, so keeping it current is part of the task, not a follow-up:

- When you change how one of these flows works (a script, a workflow, a Makefile target, a permission), update the matching file **in the same PR**.
- When you find that a step here is wrong, out of date or missing (a command fails, a step was skipped in practice, Ethan gives a new rule), fix it in the PR you are working on. If that PR is unrelated, open a small docs-only PR for it; docs-only PRs skip the heavy CI jobs and merge in minutes.
- When you do something twice that is not written down here, add a file and a line here.
- Write steps as commands to run and checks to make. Leave out history and who did what; `git log` has that.

## Topics

- [Pull requests and merging](runbook/pull-requests-and-merging.md): Branch from `origin/staging` (`make worktree NAME=<type>-<slug>` or `git switch -c <type>-<slug> origin/staging`).
- [Ethan's Mac](runbook/ethans-mac.md): Parallel threads share the Mac.
- [Dependencies and dev scripts](runbook/dependencies-and-dev-scripts.md): Renovate (`renovate.json`) owns version bumps
- [Status and cleanup](runbook/status-and-cleanup.md): `make status`: every open PR with its CI and merge state, sorted into what waits on Ethan (green PRs to approve,…
- [Mobile: OTA update or new build](runbook/mobile-ota-update-or-new-build.md): Decide with one question
- [App errors and crashes (PostHog)](runbook/app-errors-and-crashes-posthog.md): The App Store app reports errors to PostHog error tracking (project 193923)
- [Release health](runbook/release-health.md): `.github/workflows/release-health.yml` runs at 8 AM and 8 PM Central (from `main`, like every schedule) and by hand…
- [Database migrations](runbook/database-migrations.md): Write: `make db-new NAME=<name>`, keep it backwards compatible, `make db-reset`, `make db-types`, `make db-check`.
- [Edge functions on production](runbook/edge-functions-on-production.md): Deploy from GitHub, no Mac needed
- [Scheduled scrapes](runbook/scheduled-scrapes.md): Vault secrets: every secret a migration reads is listed in `supabase/vault-secrets.json` (what uses it, how dev gets it
- [Ops alerts (usage limits and failures)](runbook/ops-alerts-usage-limits-and-failures.md): `.github/workflows/ops-alerts.yml` runs `make alerts` (`scripts/dev/ops/alerts.ts`) every day at 16:00 UTC (10 AM…
- [Personal notifications](runbook/personal-notifications.md): The inbox mixes shared notifications (dashboard and CLI sends, the `notifications` table, replaced on every sync)…
- [Database size and menu retention](runbook/database-size-and-menu-retention.md): Free plan limit is 500 MB.
- [Production backups](runbook/production-backups.md): Supabase Free has no point-in-time restore and its daily backups can't be downloaded, so `db-backup.yml` ("Back up…
- [Dish renames](runbook/dish-renames.md): A dish is its normalized name (`dishes.key`), not UT's recipe number
- [Feature switches and the update message](runbook/feature-switches-and-the-update-message.md): Escape hatch while OTA updates are capped
- [Rate limits](runbook/rate-limits.md): Most people use the app on UT Wi-Fi, which reaches us from a few shared public addresses, so never limit, block or…
- [How Busy (crowd levels)](runbook/how-busy-crowd-levels.md): Issue #115. Two sources
- [Load testing](runbook/load-testing.md): `scripts/load/` holds a k6 script that plays app opens, votes and website visits against hosted dev only…
- [Production data changes](runbook/production-data-changes.md): Do it on dev first: `pnpm -s admin <group> <command> --dev`, check the result in the app or dashboard.
- [Screenshots](runbook/screenshots.md): iOS app from a cloud session
- [Local test data](runbook/local-test-data.md): Agents test against local Supabase, never dev or prod.
- [Regression QA on the app](runbook/regression-qa-on-the-app.md): Before you hand over a change to the app, run `make qa SIM=<UDID>` on Ethan's Mac (through a Remote Control session,…
- [Promotions (staging to main)](runbook/promotions-staging-to-main.md): Each promotion has its own ordered checklist in `.agents/` (now `cutover-2.2.0.md`).
- [Website hosting (Cloudflare)](runbook/website-hosting-cloudflare.md): `utdining.app` is served by the Cloudflare Worker `ut-dining-website` (moved from Vercel on 2026-12-04) (static…
- [In-app admin tools](runbook/in-app-admin-tools.md): Settings > press and hold the version number for 2 seconds.
