# Runbook

Step-by-step flows that come up again and again. `AGENTS.md` has the rules; this file has the order of operations. Recipes in `.agents/recipes/` cover one-off gotchas.

## Keep this file current

This runbook is only useful while it matches reality, so keeping it current is part of the task, not a follow-up:

- When you change how one of these flows works (a script, a workflow, a Makefile target, a permission), update the matching section **in the same PR**.
- When you find that a step here is wrong, out of date or missing (a command fails, a step was skipped in practice, Ethan gives a new rule), fix it in the PR you are working on. If that PR is unrelated, open a small docs-only PR for it; docs-only PRs skip the heavy CI jobs and merge in minutes.
- When you do something twice that is not written down here, add a section.
- Write steps as commands to run and checks to make. Leave out history and who did what; `git log` has that.

## Pull requests and merging

1. Branch from `origin/staging` (`make worktree NAME=<type>-<slug>` or `git switch -c <type>-<slug> origin/staging`).
2. One independent PR per change, based on `staging`. Do not stack PRs: a cloud session cannot merge or retarget a stacked PR (GraphQL is blocked and `gh stack` needs it). Stack only when Ethan asks, and run `gh stack` on his Mac with `--base staging`.
3. Before you push: `make verify`, then let the pre-push hook run.
4. Open the PR with REST (`gh api repos/EthanL06/UT-Dining/pulls -X POST -f base=staging ...`), conventional title, no AI attribution in the body. Then `make pr-setup PR=<n> THREAD=<project thread URL> LABELS="<labels>"`: it adds the attribution lines, assigns Ethan, requests his review and adds the labels. UI changes embed screenshots inline: `IMAGES=<dir>` uploads a folder of PNGs and embeds them (see Screenshots).
5. `make pr-ready PR=<n>`: waits for GitHub's mergeability, merges `staging` in when the branch is behind (update-branch API, a merge commit), waits for the required checks ("Lint, typecheck, test", "Conventional PR title"), ignores Vercel failures, and ends with GREEN or RED plus the log tail of each failed job. On a conflict it lists the files both sides changed; merge `origin/staging` into the branch by hand and push (never force-push), because a conflicted PR gets no `pull_request` workflow runs at all. Exit codes: 0 green, 1 red, 3 still running.
6. Ask Ethan before merging, each PR. Once he says yes, merge it yourself; don't leave it for him to click.
   - Squash merge with a hand-written message (what changed and why, no trailers): `make merge-pr PR=<n> TITLE='<title>' BODY_FILE=<file>`, which checks the base, draft state, conflicts and attribution first. Without the Makefile: `gh api -X PUT repos/EthanL06/UT-Dining/pulls/<n>/merge -f merge_method=squash -f sha=<head sha> -f commit_title='<title> (#<n>)' -f commit_message='<body>'`. If that is refused, `PUT pulls/<n>/merge-async` with the full `expected_head_sha` works.
   - A draft PR: `POST repos/EthanL06/UT-Dining/pulls/<n>/ccr/ready_for_review` first.
   - When the Vercel deploy cap is hit, ignore the Vercel checks for the merge decision.
7. After the merge, `make update-prs` merges `staging` into every other open PR that touches the same files, so they stay mergeable and CI keeps running. The "Update open PRs" workflow does the same on every push to `staging` once the `PR_UPDATE_TOKEN` secret exists (a fine-grained token of Ethan's with Contents and Pull requests write on this repo; updates made with the default `GITHUB_TOKEN` don't start CI). Without the secret it only reports. Conflicted PRs are listed, not touched.
8. For an app change, `make ota-check PR=<n>` follows the staging OTA update until it is live and prints the update page, or says the merge doesn't touch the app. It warns when native code changed and Ethan has to install a new dev build.
9. `Fixes #N` does not close issues on `staging`. Close them by hand with `state_reason=completed`.
10. Only Ethan promotes `staging` to `main` (a merge commit, the one exception to squash).
11. The promotion PR's required "Maestro on iOS" check (`mobile-e2e.yml`) runs the iOS build and Maestro flows (about 45 minutes) only when the promotion changes `apps/mobile`, `packages/core`, `pnpm-lock.yaml`, `scripts/qa`, `scripts/dev/sample` or the E2E workflow and its build action. Otherwise it passes in about a minute. Add a path there when something new can change what the flows see.

## Status and cleanup

- `make status`: every open PR with its CI and merge state, sorted into what waits on Ethan (green PRs to approve, review requests, cutover boxes, issues with open checklists), what needs an agent (conflicts, red CI) and what is still running, plus the latest run of each workflow on `staging`. It also reads EAS live: per PR whether the OTA preview is published for the head commit (or is old, publishing, failed), which dev build can run it (finished, still building, or none for that runtime), the newest EAS builds with start and finish times, the staging OTA, and the PRs merged in the last 24 hours. About 40 s. `ARGS=--json` for machine output, `ARGS="--out <dir>"` also writes `live.md` and `live.json`.
- Live snapshot: `.github/workflows/status-snapshot.yml` runs `make status` and force-pushes `live.md` and `live.json` to the orphan branch `assets/status`, readable without GitHub API access at `https://raw.githubusercontent.com/EthanL06/UT-Dining/assets/status/live.md` (and `live.json`). It runs on every push to `staging`, after every Mobile preview run, every 10 minutes once the workflow is on `main` (GitHub runs schedules only from the default branch), and by hand with `gh workflow run status-snapshot.yml --ref staging`. While an EAS build, a PR preview or the staging OTA is still moving, the run republishes every 2 minutes for up to 50 minutes, so a build that finishes shows up without a new trigger. The file is public, like the repo: it holds only PR titles, states and links.
- Reporting state (Ethan, 2026-11-27): never tell Ethan whether a build, preview, PR, check or OTA update is running, finished or merged from memory, a thread note or an old PR comment (the Mobile preview PR comment is written once and says "already running" forever). Read live state first: run `make status` (or `make ota-check`, `make pr-ready`), or read the snapshot and check its `Generated` time. Older than 15 minutes is stale: refresh it or say plainly that it is unverified.
- `make cleanup` lists merged branches (remote and local), worktrees with nothing unpushed, and stale simulator clones; `make cleanup YES=1` deletes them. Remote branches with no PR are only listed. The weekly `branch-cleanup.yml` sweep does the remote part on Mondays.

## Mobile: OTA update or new build

Decide with one question: did the iOS fingerprint change? It changes with native dependencies, config plugins, native parts of `app.config.js` or `eas.json`, and the `DEV_UPDATES` value. `apps/mobile/AGENTS.md` (Dev app, PR previews and OTA updates) has the details.

- JS-only change: no build. Merging to `staging` publishes an OTA update to channel `staging`; a PR publishes to `pr-<n>` with a QR code comment. Ethan tests it in the installed **UT Dining (Dev)** app (QA Menu > Load PR Preview, then Back to Staging). The dev app checks its channel whenever it opens or comes back to the foreground and reloads into a newer update right away (`hooks/useAutoApplyUpdates.ts`), so a staging merge shows up about 2 minutes later without relaunching twice.
- Fingerprint changed: `mobile-preview.yml` starts an EAS `preview` build with `--no-wait` and links it (about 6 minutes, longer when another build is queued, since the free plan runs one at a time). The free plan has 15 iOS builds a month, so don't start extra builds by hand, and tell Ethan when he needs to install a new build. A PR head that is only a merge of `staging` (the "Update open PRs" workflow, or Update branch on GitHub) does not start a build; the next push to the PR does, or the `dev-build` label starts one right away (the workflow removes the label again). A PR whose diff doesn't affect `@ut-dining/mobile` (by `turbo ls --affected`, which reads `pnpm-lock.yaml` per package, so a website-only dependency change doesn't count) publishes no preview and starts no build, even though the lockfile path still triggers the workflow.
- App Store releases (`production` profile, channel `production`) happen only from `main` through `release.yml`, gated by the `app-store` environment. Never publish an update to `production` from a branch.

## Database migrations

- Write: `make db-new NAME=<name>`, keep it backwards compatible, `make db-reset`, `make db-types`, `make db-check`. Never edit a migration that is already on `staging`.
- A PR that changes `supabase/migrations/` gets the `migration` label: the "Label PR" workflow adds it on every push, and `make pr-setup` adds it too. Filter on it to see which PRs need a dev or prod apply.
- Dev (hosted `ut-dining-dev`, ref `bdnlfwyfgvaployvrivk`): Ethan has given standing permission to apply migrations here without asking. `supabase link --project-ref bdnlfwyfgvaployvrivk`, then `supabase db push --dry-run`, read the list, then `supabase db push`. It needs `SUPABASE_ACCESS_TOKEN` or the database password; if the cloud environment has neither, run it through a Remote Control session on Ethan's Mac.
- Production (ref `yrmylgizphirqqkzgbth`): needs Ethan's OK for each change. Show him `supabase db push --dry-run` against the prod link (the exact list of migrations), wait for his yes, apply in timestamp order, then check the app and dashboard still load. Prod migrations go in before the code that needs them reaches `main`; pending ones are listed in PR #25.

## Scheduled scrapes

- GitHub's `schedule` trigger is best effort, and in this repo it drops or delays runs by hours (2026-11-30: the 07:00 UTC prod scrape never fired, the 15:17 one started at 20:04, the every-10-minutes status snapshot ran 3 times in a day). So Supabase starts the scrapes: pg_cron jobs `scheduled-scrape-night` (07:10 UTC) and `scheduled-scrape-morning` (15:25 UTC) call `private.dispatch_scheduled_scrape()`, which dispatches the scraper workflow with `scheduled=true` through pg_net.
- Schedule and `scheduled=true` runs first run `scripts/ci/scrape-fresh.sh`: when another full scrape ran or is running in the last 6 hours, the scrape job is skipped, so GitHub's on-time or late runs and the Supabase ones never double up. Hand runs without `scheduled` always scrape. Single-hall runs are named `Scrape <hall>` and don't count as a full scrape.
- Per project, once, in the SQL editor (Ethan, the token never goes in chat or a file): `select vault.create_secret('<token>', 'scraper_dispatch_token');` with a fine-grained token on `EthanL06/UT-Dining`, Actions read and write; then `scraper_dispatch_workflow` = `scraper.yml` and `scraper_dispatch_ref` = `main` on prod, or `scraper-dev.yml` and `staging` on dev. Without all three the jobs do nothing. Never put `scraper.yml` in dev's Vault: it scrapes into prod.
- Check it: `select * from cron.job_run_details order by start_time desc limit 5;` and `select status_code, content from net._http_response order by created desc limit 5;` (204 means GitHub accepted the dispatch, 401 or 403 means the token is wrong or expired).

## Personal notifications

- The inbox mixes shared notifications (dashboard and CLI sends, the `notifications` table, replaced on every sync) with personal ones kept only on the phone (`personal_notifications` in SQLite, 30 days). A push whose data has `audience: 'personal'`, `type: 'favorite'` or `type: 'meal-reminder'` goes to the personal table (`utils/inbox.ts`); the app saves it when it arrives in the foreground, when it is tapped, and on each launch or return to the foreground from the ones still in Notification Center. Nearby Menus never goes in the inbox.
- Meal Reminders (Settings, on by default) are local notifications 30 minutes before each planned meal, from the hall's meal times (`utils/mealReminders.ts`, rescheduled when the plan, meal times or day change). No server part.
- Favorite Alerts (Settings, off by default, needs notifications on): the app shares its favorites (dish and hall names) with `set_device_favorites`, keyed by its random device id. The `favorite-alerts` edge function matches them against the day's menus (`favorite_alert_matches`) and pushes one message to each matching phone, at most once a day (`favorite_alert_sends`). pg_cron job `favorite-alerts` calls it at 13:05 and 14:05 UTC with `scheduled: true`; it only sends during the 8 AM Central hour.
- Per project, once: `supabase functions deploy favorite-alerts --project-ref <ref>`, then in the SQL editor (Ethan, the key never goes in chat or a file) `select vault.create_secret('https://<ref>.supabase.co/functions/v1/favorite-alerts', 'favorite_alerts_url');` and `select vault.create_secret('<sb_secret_ key of that project>', 'favorite_alerts_key');`. Without both the job does nothing. Prod needs Ethan's OK.
- Check a run without sending: `curl -X POST <url> -H "Authorization: Bearer $SUPABASE_DEV_SERVICE_KEY" -d '{"dry_run":true}'` (add `"date":"YYYY-MM-DD"` or `"device_id":"…"`). Without `dry_run` it really sends.
- Push to one phone: `pnpm -s admin notifications send ... --device <id> --send`. The id is the small text under the version in Settings. It sends to that phone only and lands in its personal inbox. This is the safe way to test a push on prod; a send without `--device` goes to every phone.

## Database size and menu retention

- Free plan limit is 500 MB. Almost all of it is menu history (`nutrition`, `food_item`, `allergens`). Check the size in the Supabase SQL editor with `select pg_size_pretty(pg_database_size(current_database()))`.
- The scraper deletes menus older than the `MENU_RETENTION_DAYS` repo variable (90, Ethan's choice on 2026-11-27) after each run; `DEV_MENU_RETENTION_DAYS` does the same for `scraper-dev.yml`. Unset means no pruning. Set the prod variable only once the open data export has the full history in the repo. The export (EthanL06/ut-dining-data) is the archive: if it stops committing for more than about 80 days, unset `MENU_RETENTION_DAYS` until it catches up, so no unarchived day is pruned.
- Deleted rows free space for reuse but do not shrink the reported size. After a large one-time prune, run `VACUUM FULL nutrition, food_item, allergens, menu_category, menu;` in the SQL editor (prod needs Ethan's OK). It locks those tables for a few seconds, so run it outside meal times.

## Production data changes

1. Do it on dev first: `pnpm -s admin <group> <command> --dev`, check the result in the app or dashboard.
2. Preview prod: same command with `--prod --dry-run`. Paste the full before/after output to Ethan.
3. Wait for his OK, then run it with `--prod --confirm-prod yrmylgizphirqqkzgbth`.
4. Re-read the rows (`--prod --json`) and confirm the change. The App Store app picks up location data on its next 6-hour refresh or pull to refresh; no release needed.
- Many commands: write them to a plan file, one admin command per line without the target flags (`locations set-hours "Wendy's" --days all --ranges 00:00-04:00,10:00-23:59`). `make data-change PLAN=<file> TARGET=dev` backs up the admin tables, then dry-runs every command; `APPLY=1` runs them and reads the tables back into `changes.md` (every changed field). For prod: `TARGET=prod` dry run, show Ethan the output, then after his OK `TARGET=prod APPLY=1 CONFIRM=yrmylgizphirqqkzgbth`. Backups and reports land in `.context/data-changes/<plan>/<time>-<target>/` (`before.json` is the rollback source). Push notifications are refused in a plan.
- Push notifications reach real phones on every target: show the exact title and body and get Ethan's OK before `--send`.
- Never test against prod. If the `SUPABASE_PROD_*` variables are missing, say so; don't look for keys elsewhere.

## Screenshots

- iOS app: Ethan's Mac first, through a Remote Control session in the PR's worktree: `make pr-screenshots PR=<n> SCREENS="home map"`. It leases its own simulator clone (never one of Ethan's), takes light and dark, pushes them and embeds them inline in the PR body. It falls back to the `screenshots` PR label (CI, about 30 to 60 minutes, also embeds) by itself when the Mac is busy; from a cloud session when the Mac is offline, run `scripts/qa/pr-screenshots.sh <n> --ci`. For other simulator work, `make sim-lease OWNER=<thread>`, and `make sim-release` (every lease of this worktree) the moment you no longer need it, not when the thread ends (Ethan, 2026-11-27). Merging with `make merge-pr` releases the PR's leases on the Mac by itself. The launchd sweeper (`make sim-sweeper`; `ARGS=status` checks it, and says when its copy of the scripts is older than the repo's) catches the rest every 5 minutes: leases of merged or closed PRs, removed worktrees, simulators idle for 15 minutes (a running Metro does not count as use) and orphaned Metro or Maestro processes. If `ARGS=status` says it is not installed, install it.
- Every screenshot run (Mac, `make screenshots`, `make pr-screenshots` and the CI workflow) waits for Home before each deep link, then runs `scripts/qa/screenshot-splash-check.ts` on the new PNGs and fails when one shows only the launch splash or one flat color, so a bad shot is never pushed or embedded. Maestro's wait text can match under the splash, so a passing flow alone does not prove the image is right. Check a folder by hand with `make check-screenshots DIR=<dir>` (about 50 ms per image).
- Web: take them in the container (agent-browser with the preinstalled Chromium).
- Web or any other images: `make pr-setup PR=<n> IMAGES=<dir>` pushes them to `assets/pr-<n>` and embeds each inline. iOS shots from `make pr-screenshots` get their own light and dark table, so the two sections live side by side. Every image inline in the PR body, never a link to an index or a "full set".
- Before claiming a visual change, check the current state first; it may already look that way.

## Local test data

- Agents test against local Supabase, never dev or prod. `make db-up`, then `make db-fresh`: the schema, the locations in `supabase/seed.sql`, and sample menus and places with the known edge cases, in about 40 s with no network. `SAMPLE_TODAY=YYYY-MM-DD` pins the date.
- Hit an edge case the sample data lacks? Add it to `scripts/dev/sample/data.json` and its README table in the same PR.
- Real menus: `make db-seed DAYS=3` scrapes UT's site into the local database. The fixed E2E menus: `make db-fixtures`.

## Regression QA on the app

- Before you hand over a change to the app, run `make qa SIM=<UDID>` on Ethan's Mac (through a Remote Control session, on your own simulator clone). It runs the flows in `apps/mobile/e2e/qa` against the sample data at fixed Central times, about 10 minutes. It loads the sample data into local Supabase itself (no reset); `make db-fresh` first if the database is in an unknown state. Add `ARGS="--fixture-server --port <free Metro port>"` to leave the shared local Supabase alone: the script serves the sample data itself and starts its own Metro pointed at it.
- One flow: `make qa SIM=<UDID> ARGS=apps/mobile/e2e/qa/central-time.yaml`.
- Fastest loop: `make qa SIM=<UDID> ARGS="--build-app --affected"`. `--build-app` installs a cached release build pointed at a shared fixture server (no Metro, no dev client, no local Supabase), and `--affected` runs only the flows your diff touches (map in `scripts/qa/qa-affected.ts`). Run the full suite (`ARGS=--build-app`) once before handing over.
- When the Mac is offline, add the `qa` label to the PR: `.github/workflows/mobile-qa.yml` runs the same suite on a GitHub macOS runner (about 30 to 60 minutes). It is optional and not a required check.
- Fixed a bug you found by hand? Add a flow for it to `apps/mobile/e2e/qa` (and the edge case to the sample data) in the same PR.

## Production cutover (2.0.0)

- Before the `staging` to `main` merge: the checklist in PR #25 (prod migrations in order, prod Auth URLs, support links, the App Store release, the website move). Each prod step needs Ethan's OK.
- After the merge: issue #64 (Email sign-in off, one `manual-push-notification` deploy to prod, suspend the Render cron before the next 07:00 UTC, check Vercel production builds, `status.utdining.app/api/status`, ruleset and Renovate steps).
- `make cutover` lists the steps of both and runs the read-only checks (site pages, the App Store version, `/api/status`, the dashboard). `make cutover ARGS="--run <step>"` dry-runs one prod step (`supabase db push --dry-run`, admin `--dry-run`). Only with Ethan's OK for that step: `ARGS="--run <step> --confirm-prod yrmylgizphirqqkzgbth"`, which also asks for the step id to be typed in a terminal, so it can't run unattended. Run prod steps on the Mac.
- Tick the boxes on #25 and #64 as steps are done, and add any new prod step to them and to `scripts/dev/ops/cutover.ts` rather than to chat.

## In-app admin tools

Settings > press and hold the version number for 2 seconds. It opens Google sign-in (same allowlist as the dashboard: `dashboard_admins` plus Google OAuth, checked by `is_dashboard_admin()`), then Settings > Admin: Refresh Menus, Edit Places, Health. Nothing in the app shows the gesture, and every admin screen re-checks the session with the server and sends anyone else back to Settings.

- Server checks: place edits go through the `location` RLS write policies (admins only), menu freshness is `admin_menu_freshness()`, and refresh and the scraper and crash panels are the `admin-tools` edge function, which refuses any caller that is not an admin. The GitHub and PostHog keys live only in that function's secrets.
- Per project, once: add `ut-dining-dev://admin-auth` (dev) or `ut-dining://admin-auth` (prod) to Authentication > URL Configuration > Redirect URLs, deploy `admin-tools` (`supabase functions deploy admin-tools --project-ref <ref>`), and set its secrets with `supabase secrets set --project-ref <ref>`: `ADMIN_GITHUB_TOKEN` (fine-grained token on `EthanL06/UT-Dining`, Actions read and write, set by Ethan, never in chat), and optionally `ADMIN_POSTHOG_API_KEY` (personal key with query read) and `ADMIN_POSTHOG_PROJECT_ID` for the crash counts. The function picks `scraper-dev.yml` on `staging` for dev and `scraper.yml` on `main` for prod from its project URL; `ADMIN_SCRAPER_WORKFLOW` and `ADMIN_SCRAPER_REF` override that (for example to test a branch). Missing secrets show "Not set up" instead of failing.
- Total downloads (Health > App Store) come from App Store Connect Sales reports: first-time downloads (product types 1, 1F, 1T, 1E, 1EP, 1EU, F1) summed over yearly reports from `ADMIN_ASC_START_YEAR` (default 2023), monthly reports for this year and daily reports for this month, cached for 6 hours in the service-role-only `admin_cache` table. Secrets: `ADMIN_ASC_KEY_ID`, `ADMIN_ASC_ISSUER_ID`, `ADMIN_ASC_PRIVATE_KEY` (the .p8 contents, from App Store Connect > Users and Access > Integrations > App Store Connect API, a team key with the Sales and Reports role), `ADMIN_ASC_VENDOR_NUMBER` (Payments and Financial Reports, top left), and `ADMIN_ASC_APP_ID` (the app's Apple ID, so other apps on the account are not counted).
- Refresh dispatches the scraper workflow with the `location` input, which sets `ONLY_LOCATION` and skips the places sync. It refuses while another run of that workflow is queued or running.
