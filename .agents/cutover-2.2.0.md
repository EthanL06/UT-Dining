# Cutover guide: 2.2.0 (staging to main)

One ordered list for promoting `staging` to `main` as app version 2.2.0. Tick each box as it is done. Every step marked **prod** changes production and needs Ethan's OK for that step first; agents prepare, dry-run and check, Ethan says go.

Prod state below was read on 2026-12-08 (read-only queries). Read it again on the day: `make status` for PRs and builds, and the prod checks in step 2.

## 0. Before the day

- [ ] Land on `staging`: the 2.2.0 version bump (`app.config.js` and `apps/mobile/package.json`; the fingerprint skips the version, so no dev build), the volume-button unmute for Year in Food (native, needs its own dev build), and decide on #433 (widget timeline speed).
- [ ] Staging CI green and the newest dev build tested on Ethan's phone. Staging adds native packages since 2.1.0 (PostHog crash reports plugin, `expo-audio`, `react-native-view-shot` 6.4), so 2.2.0 needs a new App Store build; an update over the air can't carry it.
- [ ] Repo secrets and variables (Settings > Secrets and variables > Actions; agents can't list them). New jobs on `main` need:
  - `SUPABASE_PROD_MONITOR_TOKEN`, `POSTHOG_PERSONAL_API_KEY`: ops alerts, weekly digest, release health.
  - `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, `SUPABASE_PROD_DB_URL`, variable `BACKUP_AGE_RECIPIENT`: nightly backups.
  - Already used on `main`: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_PROD_ACCESS_TOKEN`, `SUPABASE_PROD_ANON_KEY`, `EXPO_TOKEN`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `PR_UPDATE_TOKEN`, variables `RELEASE_EAS_BUILD` and `RELEASE_APP_STORE_SUBMIT` = `true`.
  - Optional: `CLOUDFLARE_ANALYTICS_TOKEN`, `VERCEL_TOKEN`; EAS `production` environment `HOG_PERSONAL_API_KEY` and `HOG_PROJECT_ID` for readable crash stack traces.
- [ ] Nothing to add: edge function secrets on prod already match dev, the Vault already has `favorite_alerts_url` and `favorite_alerts_key` (the push worker reuses them), and anonymous sign-ins are on with 1,000 an hour and 1,500 token refreshes per 5 minutes.
- [ ] Pick a window clear of the scrapes and alerts (07:10, 13:05, 14:05 and 15:25 UTC) and of meal rushes. 8 PM to 11 PM Central works.

## 1. Backup (Ethan's Mac)

`db-backup.yml` only runs from `main`, so the first backup is by hand. Docker must be running.

- [ ] In a staging worktree (`make worktree NAME=cutover REF=origin/staging`), with the Session pooler URL typed into the shell (never into chat): `DB_URL='<prod session pooler URL>' scripts/dev/db-backup.sh dump ~/ut-dining-backups/pre-2.2.0`, then `AGE_RECIPIENT=<public key> scripts/dev/db-backup.sh pack ~/ut-dining-backups/pre-2.2.0 ~/ut-dining-backups/pre-2.2.0.tar.gz.age`.
- [ ] `make db-backup ARGS="verify $HOME/ut-dining-backups/pre-2.2.0"` restores it into a throwaway database and checks row counts.
- [ ] The function bodies these migrations replace are saved as rollback SQL in the project files (`cutover-2.2.0/rollback.sql`).

## 2. Database migrations (**prod**)

Nine, in this order. All add things; shipped 2.0 and 2.1 apps keep working.

| Migration | What it does | Undo |
| --- | --- | --- |
| `20261204220000_dish_ratings_min_setting` | Minimum votes from the server. Already pasted on prod 2026-12-04 but not recorded, so the push runs it again (safe: `if not exists`, `create or replace`). | Not needed. |
| `20261205040000_user_devices_limits` | Checks and caps push device registration. | `drop trigger check_user_device on public.user_devices;` |
| `20261207090000_push_queue` | Push queue tables, `push-worker` and `push-messages-cleanup` cron jobs. | Unschedule both jobs; redeploy the 2.1.0 push functions. |
| `20261207230000_feature_switches` | Feature switches and the update message. Missing switch = on, except `year_in_food`, which stays off. | Leave it; switches default to on. |
| `20261208020000_stable_dish_ids` | Dish IDs and rename review; backfills from menus, keeps every vote. Replaces the scraper's upload function, so it must go in before the merge. | Restore the old functions from `rollback.sql`. |
| `20261209050000_sync_versions` | One version per table group, so 2.2 apps download places, the inbox and scores only when they changed (#447). Read-only. | `drop function public.sync_versions();` (apps fall back to downloading everything). |
| `20261209060000_crowd_levels` | How Busy (#115): menu-open buckets, usual curves, one-tap reports, the `crowd-sync` cron job (reuses the Favorite Alerts Vault URL and key). | Turn the `crowd_levels` switch off; `select cron.unschedule('crowd-sync');`. |
| `20261209070000_crowd_hidden_places` | Hides How Busy for Jester City Market. | Delete its row from `crowd_hidden_places`. |
| `20261209110000_crowd_settings` | How Busy thresholds as server settings (`app_information.crowd_settings`, `crowd_settings()`); empty means today's defaults. | Leave it; empty settings use the defaults. |

- [ ] Before: note the number of rows from `select count(*) from dish_scores()` and `select count(*) from dish_ratings` (548 votes on 2026-12-08, 460 of them the vote top-up).
- [ ] Ethan, in the staging worktree: `pnpm exec supabase link --project-ref yrmylgizphirqqkzgbth` (prod account login), `pnpm exec supabase db push --dry-run`. It must list exactly the nine above. Show it, wait for go.
- [ ] `pnpm exec supabase db push`, then link back to dev: `pnpm exec supabase link --project-ref bdnlfwyfgvaployvrivk`.
- [ ] After (agent, read-only): `dish_scores()` and `dish_ratings` counts unchanged; `dishes` filled; cron jobs `push-worker` and `push-messages-cleanup` present; trigger `check_user_device` present; `select public.sync_versions()` returns four versions; `app_information.feature_switches` has no `year_in_food: true`; `min_dish_ratings` still 1.
- [ ] The app opens, scores show on the prod app, the dashboard Ratings and Configuration pages load.

## 3. Promote (**prod**)

- [ ] Open the `staging` to `main` PR. Required checks include "Maestro on iOS" (about 45 minutes, because the app changed). Ignore Vercel if its daily cap is hit.
- [ ] Ethan merges it with a merge commit (the one exception to squash).
- [ ] `release.yml` runs on the push: tags `v2.2.0`, drafts the GitHub release, adds a hidden 2.2.0 changelog row on prod, starts the EAS `production` build (1 of 15 a month), then waits on the `app-store` environment before it submits.

## 4. Right after the merge (**prod**)

- [ ] Actions > Deploy edge functions > Run workflow on `main` with `push-worker manual-push-notification scheduled-push-notification favorite-alerts admin-tools crowd-sync`. Leave `qa-test-push` off prod.
- [ ] Push check, one phone only: `pnpm -s admin notifications send ... --device <Ethan's device id> --send --prod` (Ethan approves the title and body). Never a broadcast test. `select * from push_jobs order by created_at desc limit 1` shows it done.
- [ ] Website deploys from `main` by itself (`website-deploy.yml`). Check [utdining.app](https://utdining.app/), [a place page](https://utdining.app/place/j2-dining/), the [privacy policy](https://utdining.app/privacy-policy/) and `/.well-known/apple-app-site-association` (200). Year in Food pages stay hidden (their blog post is `draft: true`).
- [ ] Dashboard production on Vercel: Ratings (Possible Renames), Traffic, Configuration (Feature Switches) load.
- [ ] Year in Food stays off: `pnpm -s admin config switches --prod` shows `year_in_food` off.

## 5. Jobs that start once they are on `main`

Check each one's first run in Actions:

- [ ] Refresh today's menus (`menu-refresh.yml`, hourly at :40 from 7:40 AM to 9:40 PM Central). Run it once by hand right after the merge.
- [ ] Back up production (`db-backup.yml`) after the next prod scrape; a file appears in R2 `ut-dining-backups/daily/`.
- [ ] Ops alerts (16:00 UTC daily), weekly digest (Mondays 13:00 UTC), release health (8 AM and 8 PM Central).
- [ ] The next full scrape still runs (07:10 UTC) and calls `sync_dishes` without errors.

## 6. App Store (**prod**)

- [ ] Ethan approves the `app-store` environment once the build finishes, or submits from EAS by hand.
- [ ] App Store Connect, before Submit for Review: What's New text, description, keywords, review notes, screenshots, and App Privacy. 2.2.0 sends crash and error reports to PostHog, so App Privacy needs Crash Data (and Other Diagnostic Data if asked) if it isn't there yet. Accept any new agreement.
- [ ] Write the 2.2.0 changelog text and publish the hidden row (`pnpm -s admin changelog upsert 2.2.0 --add-change "..." --publish --prod`, dry run first, prod with OK). Publish the GitHub release draft.
- [ ] After Apple releases it: set required version to 2.2.0 (Dashboard > Configuration, or `pnpm -s admin config set-app-version 2.2.0 --yes --prod`, prod with OK). Same as 2.1.0. Optional update message.
- [ ] `gh workflow run release-health.yml --ref main` starts the 72-hour watch right away.

## 7. Updates over the air

- [ ] None planned. The Expo free plan's update users are over the monthly cap until about January 1, so urgent fixes go through the App Store. 2.2.0's updates only reach 2.2.0 builds.
- [ ] Any later production update: from `main`, `npx eas-cli@latest update --channel production --environment production --platform ios` in `apps/mobile`, then `make ota-sourcemaps` and the release health run.

## 8. Search Console

- [ ] Resubmit `https://utdining.app/sitemap.xml`.
- [ ] Request indexing: [J2](https://utdining.app/place/j2-dining/), [Kins](https://utdining.app/place/kins-dining/), [JCL](https://utdining.app/place/jcl-dining/).

## 9. Later

- [ ] Once most people are on 2.2.0 (PostHog App versions dashboard): remove the 460 top-up votes (`/mnt/project-files/dish-ratings/vote-topup/remove.sh`, prod with OK).
- [ ] When Ethan is ready: `config set-switch year_in_food on --prod` and remove `draft: true` from the Year in Food post.
- [ ] About December 11: remove the `utdining.app` domain from the old Vercel website project.

## Rollback

Pick the smallest one that fixes it.

- A feature misbehaves: turn its switch off (`ratings`, `favorite_alerts`, `live_activities`, `sharing`, `year_in_food`) from Dashboard > Configuration. Works for every installed version within one menu refresh.
- Website: Cloudflare > Workers > `ut-dining-website` > Deployments > roll back to the previous version.
- Dashboard: Vercel > the dashboard project > Deployments > Instant Rollback.
- Edge functions: run Deploy edge functions from a `main` that has the revert, or from Ethan's Mac at tag `v2.1.0` with `supabase functions deploy <name> --project-ref yrmylgizphirqqkzgbth`.
- Database: paste `rollback.sql` (old function bodies, drops the device trigger, unschedules the push jobs) in the prod SQL editor. New tables stay; nothing reads them once the functions are back. Revert the merge on `main` first so the scraper and functions match.
- Whole database, last resort: restore the step 1 backup ("Restore production" in `.agents/runbook/production-backups.md`).
- App build: in App Store Connect, remove 2.2.0 from review or pause the phased release; keep required version at 2.1.0.
