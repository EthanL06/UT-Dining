# Load test

A [k6](https://k6.io) script that plays thousands of phones and website visitors against the **hosted dev** Supabase project, to find where response times or errors break before real traffic does. It refuses the production URL.

## Run it

- GitHub: Actions > **Load test (dev)** > Run workflow, pick a profile. The run summary has the report and the raw k6 results are an artifact for 14 days.
- Locally: `make load-test PROFILE=smoke` with k6 installed (`brew install k6`) and `SUPABASE_DEV_URL`, `SUPABASE_DEV_ANON_KEY` and `SUPABASE_DEV_SERVICE_KEY` set.

| Profile | What it does | Time | Dev egress |
| --- | --- | --- | --- |
| `smoke` | Today's peak for 1 minute | 1 min | about 3 MB |
| `peak` | Ramps from today's peak to `SCALE` (default 10x) over 3 minutes and holds it 10 minutes | 14 min | about 300 MB at 10x |
| `stress` | 10x, then `MAX_SCALE / 2`, then `MAX_SCALE` (default 40x); stops early once most app opens fail | 15 min | about 650 MB at 40x |

Egress counts toward the dev project's monthly quota (the Free plan includes 5 GB), not production's. Run `smoke` first, and leave a few days between big runs.

## What one simulated user does

`app_open` is one launch or return to the app (`apps/mobile/services/database/sync.ts`): the shared tables, dish scores and the menu calendar in parallel, every page of menu versions, then one full menu day for a share of opens (the download a phone does after a scrape changed that day), the push token check, and for a few opens a new push token or a favorites upload. `vote` is one rating (`rate_dish`) from an anonymous account, then the score refresh the app does after it. `website` is a visitor on utdining.app/menus (`get_menu_calendar` and `get_menu_day`). Requests send `Accept-Encoding: gzip` like iOS does.

Set `MENU_FILES_URL` (the workflow sets the staging site) to play the app since #393: the menu calendar and versions come from `calendar.json` and menu days from `days/<date>.json` on that site, with `get_menu_day` on Supabase only when a file is missing, and each open asks `sync_versions` first and downloads the places, inbox and scores only for `tableDownloadShare` of opens (#447). Without it, menus come from Supabase like 2.1.0 and older apps. `utdining.app` is refused.

## Traffic model

`traffic.json` holds today's busiest-hour numbers, which every profile multiplies:

- `appOpensPerMinute` 18: about 1,300 daily users opening the app about 4 times a day, with about 20% of a day's opens in the lunch hour.
- `menuDayShare` 0.2: a fifth of opens download a full menu day.
- `tableDownloadShare` 0.1: with `MENU_FILES_URL`, a tenth of opens find a changed table (a new notification, an edited place or new votes) and download them all, which overstates it, since the app downloads only the changed ones.
- `votesPerMinute` 3, `websiteVisitsPerMinute` 2, `newDeviceShare` 0.02, `favoritesShare` 0.05.
- `voters` 25: anonymous accounts made in setup and shared by every vote. Supabase allows 30 anonymous sign-ins an hour per IP address by default, and a runner has one address.

Correct these from PostHog when real numbers drift; the report's "x today" column divides by `appOpensPerMinute`.

## Cleanup

Everything the test writes is marked: device ids start with `loadtest-` and the anonymous voters carry `load_test: true`. The k6 teardown deletes the voters (their votes go with them), and `cleanup.ts` deletes the `loadtest-` rows from `user_devices`, `device_favorites` and `favorite_alert_sends`. The workflow runs both even when k6 fails.

## Reading the report

`report.ts` turns the k6 results into 30 second windows (app opens a minute, the multiple of today, requests a second, p95 and failures) plus a table per request, and names the first window where p95 passed 2 s or more than 1% of requests failed.

Dev runs the same Free compute as production, but it holds fewer days of menus, so prod's menu versions list is longer than dev's. A runner sends everything from one IP address, which is close to students on campus Wi-Fi but not to phones on cellular.
