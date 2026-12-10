# UT Dining Scraper

Scrapes UT Austin's FoodPro menus, nutrition labels and allergens for the seven UHD locations and writes them to Supabase through the `insert_multiple_locations_and_menus` function.

```sh
pnpm --filter @ut-dining/scraper start   # or make scrape from the repo root
pnpm --filter @ut-dining/scraper test
```

Node runs the TypeScript directly. Environment variables come from `.env` or `.env.local` (written by `make setup` / `make env-local`). `make db-seed DAYS=3` scrapes into local Supabase without touching `.env.local`. In production `.github/workflows/scraper.yml` runs it twice a day, at 1 AM and 9:17 AM Central, and retries a failed run once after 10 minutes. `.github/workflows/menu-refresh.yml` rescrapes only today (`DAYS_TO_SCRAPE=1`) every hour from 13:40 to 02:40 UTC, because UT edits the day's menus after posting them (J2 dropped dishes from dinner on 2026-12-07 after the morning scrape). When a menu changed it redeploys the website so the app's menu files update too.

## Configuration

| Variable              | Default | Purpose                                                            |
| --------------------- | ------- | ------------------------------------------------------------------ |
| `DAYS_TO_SCRAPE`      | `1`     | Days to scrape, starting today in Central time                     |
| `ENABLE_SUPABASE`     | unset   | `true` uploads to Supabase; anything else is a dry run             |
| `SUPABASE_URL`        |         | Required when uploading                                            |
| `SUPABASE_KEY`        |         | Service role key, required when uploading                          |
| `CONCURRENCY`         | `32`    | Requests in flight to FoodPro at once                              |
| `START_DATE`          | today   | First day to scrape as `YYYY-MM-DD`, for testing and backfill      |
| `MENU_RETENTION_DAYS` | unset   | When uploading, delete menus older than this many days (minimum 7) |
| `ONLY_LOCATION`       | unset   | Scrape one location by its app name (`Kins Dining`); the workflows' `location` input sets it |
| `SAVE_RAW_PAGES`      | unset   | `true` also saves every FoodPro page the run read to `data/raw` (see Saved FoodPro pages) |

Every run also writes the scraped data to `data/ut_menus_<timestamp>.json`.

## How it works

1. For each day and location, fetch the short menu page and collect the meal links.
2. Fetch each meal's long menu and read its stations, items, recipe numbers and allergen icons.
3. Fetch each recipe's nutrition label once, however many stations, locations or days serve it.
4. Each item's allergens are the union of its menu icons and the ALLERGENS line on its label, because FoodPro's icons sometimes miss allergens the label lists. Vegan and vegetarian are cleared when the label lists an animal allergen.
   When a station lists the same name for more than one recipe, one item is kept with the first recipe's nutrition, every recipe's allergens, and only the dietary flags that all recipes share.
   A nutrient that the label leaves blank is stored as null, not zero.
5. Upload each location-day as its own transaction, two at a time, so a slow or failed day never blocks the rest. The database function replaces a menu's stations and items when it already exists, so every day in the range is refreshed on every run.

6. With `MENU_RETENTION_DAYS` set, delete menus older than that many days through `prune_old_menus`, 200 menus per call until none are left. Deleting a menu cascades to its stations, items, nutrition and allergens. The app only reads menus from 2 days back, and the daily open data export keeps the history.

All requests share one pool of `CONCURRENCY` connections with retries and backoff. If a meal's page or any of its labels still fails after retries, that meal is left out of the upload so the previous data stays, and the run exits non-zero.

## Performance

A 5-day run takes about 15 to 30 seconds to scrape and 2 to 8 seconds to upload. The whole GitHub Actions job, including checkout and install, takes under a minute.

| 5 days                            | Scrape  | Upload | FoodPro requests | Items |
| --------------------------------- | ------- | ------ | ---------------- | ----- |
| Full week (PR #18, local)         | 28–32 s |        | 1,164            | 4,105 |
| Nov 27 to Dec 1 (Actions, dev)    | 20–27 s | 2–8 s  | 896              | 2,497 |
| Nov 26 to 30, Thanksgiving (dev)  | 15–19 s | 2–6 s  | 725              | 1,654 |

The previous scraper took 69 to 81 seconds for the same full week and made 4,210 requests. FoodPro serves about 40 to 50 requests a second however many connections are open, so the request count sets the runtime. That is why each recipe's label is fetched only once per run. The run log prints the time, request count, retries and upload time, so the numbers for any run are in its Actions log.

## Health check

Every run also checks that FoodPro still looks the way the parser expects and writes `data/health.json` and `data/health.md`. It tells three cases apart:

- **No menu posted.** FoodPro shows "No Data Available" for the location or meal. This is normal on holidays and breaks and is never a problem. A run where UT posted nothing at all exits 0.
- **Layout changed.** A location page has no meal links and no "No Data Available" note, a meal page links nutrition labels the parser could not turn into items (fewer than half), the meal name cannot be read, or more than a quarter of the nutrition labels come back with no nutrition facts. The run exits non-zero and that meal is not pruned, so the previous data stays.
- **New allergens or icons.** A label lists an allergen, or a menu shows an icon, that the parser has no mapping for.

Pages that fail to load after retries are listed too.

`scraper-dev.yml` runs nightly against the dev project and on every push to `staging`. When the check finds a problem it opens one issue labeled `scraper-health`, assigned to the repo owner, and comments on it on later failing nights. The first clean run closes it. Runs from other branches do not touch issues.

## Saved FoodPro pages

Production runs keep every FoodPro page they read, so a parser fix can be checked against past menus and a real page can become a test fixture. With `SAVE_RAW_PAGES=true` a run writes `data/raw/manifest.json` (dates, locations, and each URL with the SHA-256 of its page) and `data/raw/pages/<sha256>.html`, one file per distinct page. `scraper.yml` uploads every run from `main`, and `menu-refresh.yml` uploads the runs where UT changed today's menu, to the `ut-dining-backups` R2 bucket as `foodpro/YYYY/MM/DD/<HHMMSS>-<scrape|refresh>.tar.xz` (Central time). They use the backup token (`R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY`, `CLOUDFLARE_ACCOUNT_ID`); a missing secret only warns. A 15-day run is about 1,070 pages and 35 MB, and about 400 KB packed. The `foodpro/` prefix has no lifecycle rule, so it is kept.

```sh
make raw-pages ARGS="list 2026-12-09"                          # runs saved that Central day
make raw-pages ARGS="replay foodpro/2026/12/09/011021-scrape.tar.xz"  # parse it again with today's code
make raw-pages ARGS="get foodpro/2026/12/09/011021-scrape.tar.xz /tmp/run"
pnpm --filter @ut-dining/scraper replay /tmp/run               # same as replay, from a folder (absolute path)
```

A replay serves every request from the saved pages (a nutrition label is found by its recipe number, whichever location linked it), writes `data/*.json` and the health report as a live run does, and never uploads, even with `ENABLE_SUPABASE=true`. Replaying a run with unchanged code gives the same JSON as the run itself.

## Output

The JSON shape, location names, meal names and allergen keys are the same as the previous scraper's, so the database function and the apps need no changes.

## Restaurants, cafés, markets and food trucks

`pnpm --filter @ut-dining/scraper places` (or `make places`) keeps the hours and payment methods of the places that UT runs in step with UT's own sites. Both scraper workflows run it after the menus, so production updates twice a day and dev nightly. The dining halls (J2, JCL and Kins) sync their hours the same way, so finals and break weeks show up in the app; their payment methods and meal times stay manual. Private and campus vendors that post their own hours sync from their sites: all four Lucky Lab campus spots (one page, [luckylabcoffee.com/locations](https://luckylabcoffee.com/locations)); O's Campus Café at EER and POB (one page each; the parser reads the first "Hours of Operation" block, so a dated semester note above the template wins); the four AT&T Hotel restaurants, Gabriel's, The Carillon, One Twenty 5 and Moontower ([meetattexas.com/hotel/restaurants](https://meetattexas.com/hotel/restaurants), one block per restaurant found by its logo, with The Carillon's breakfast, lunch and dinner combined); Wendy's in Jester (its store page, with hours past midnight moved onto the next day, the way the dashboard stores them); Shake Smart at Gregory Gym (its table on [RecSports' facility vendors page](https://www.utrecsports.org/services/facility-vendors)); and Under the Oaks Café and Commons Cafe, whose pages say "open Monday through Friday, 7:30 a.m. – 2:00 p.m." in a sentence. The food trucks in the Dobie lot at 2011 Whitis Ave (Pinch, Gyro Delicious and Pastissimo Pastatruck) and Tikka House Express inside Dobie post their hours only on Google Maps, so they sync from the [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/place-details) by place ID, asking only for `regularOpeningHours` and `businessStatus` (the Place Details Enterprise SKU, 1,000 free calls a month). The key comes from the `GOOGLE_PLACES_API_KEY` repo secret, sent as a header so it never shows in a URL or report; without it those trucks keep their hours and show up as vendor problems. A truck Google lists as temporarily or permanently closed is reported, not changed. After each run with `ENABLE_SUPABASE=true`, the sync saves when it checked and which places it could not read in `place_sync_status`, which the status page's Place Hours row reads. The AT&T Hotel restaurants, Wendy's and the Google Maps trucks have `openOnBreaks`, so they keep their hours through UT's break weeks; the other vendor spots close with the buildings. Still manual, because no source works from GitHub Actions: Starbucks, Gong Cha, Burrito Factory and Oma's Kitchen in Dobie (only Google and delivery apps list them), Texas EXpresso (texasexes.org blocks automated requests), George's Café (housing.utexas.edu still has an old George's page with out-of-date hours and a J2 menu link), and O's at GSB and LBJ, which still say "Closed for Summer".

| Source | What it gives |
| --- | --- |
| [housing.utexas.edu/dining/hours-of-operation](https://housing.utexas.edu/dining/hours-of-operation) | Hours for the dining halls and every UHD restaurant, coffee shop, market and two food trucks, one table per date range: the semester, Thanksgiving, finals, closing week |
| housing.utexas.edu `dining-locations/<list>/<slug>` pages | Methods of payment |
| [universityunions.utexas.edu/eat/food-trucks](https://universityunions.utexas.edu/eat/food-trucks) and each truck's page | The current trucks and their weekly hours |
| Vendor sites in `src/places/vendors.ts` (Lucky Lab, O's Campus Café, AT&T Hotel, Wendy's, RecSports, Thompson Conference Center, Commons) | Weekly hours of those vendor spots |
| Google Places API (`src/places/google-places.ts`, needs `GOOGLE_PLACES_API_KEY`) | Weekly hours of the Dobie lot food trucks |

How a run works:

1. Fetch the pages above (about 45 requests, about 3 seconds) and the `location` rows.
2. For each place in `src/places/sources.ts`, build `regular_service_hours` for the next seven days, starting today. Each day comes from the shortest UHD date range that covers it and lists the place, so a break week replaces the semester hours for the days it covers and the app shows breaks without an update. Food trucks without a UHD row use their Unions weekly hours, and vendor spots their site's weekly hours, both closed on days inside a UHD range named "Break", because the Unions page says trucks close for breaks and the campus vendors close with the buildings. A day no range covers (UT has not posted next semester yet) keeps its current hours. Midnight is stored as 2359, as the dashboard does.
3. Payment methods come from the UHD page of each place. Bevo Pay is gone since August 2026, so it drops out of every synced place.
4. Only rows that changed are written, with `ENABLE_SUPABASE=true`. Without it the run only prints what would change.
5. `data/places.json` has the computed week for every place, and `data/places-health.json` and `places-health.md` list what needs a person:
   - **New on UT's sites**: a place on a UHD list, the Unions truck list or the hours table that `sources.ts` does not know. Add it with `pnpm -s admin locations create --file <place.json>`, then a line in `sources.ts`.
   - **No longer listed by UT**: a place in `sources.ts` that UT dropped. Check whether it closed.
     A truck UT lists only on the Unions [Dining Hours](https://universityunions.utexas.edu/dining-hours) page and not on its food truck list (Guatemala Love since December 2026) has `offTruckList: true`, so the run still syncs its hours from its own page without flagging it.
   - **Missing from the app**: a name in `sources.ts` with no `location` row of that name. `sources.ts` matches rows by name, so renaming a place in the dashboard needs the same change there.
   - **Pages the scraper could not read** and **pages that failed to load**: these make the run exit 1, and nothing is written for the place they belong to.
   - **Vendor sites the scraper could not read**: a vendor page that failed to load or lists no hours. The place keeps its hours, and the run does not fail, since a vendor's own site changes more often than UT's.

`scraper-dev.yml` turns that report into one issue labeled `places-health`, assigned to the repo owner, through `scripts/ci/health-issue.sh`. It comments only when the report changed and closes the issue on the first clean run. New, missing and dropped places open the issue without failing the job.

To stop syncing a place, remove its line from `sources.ts`; its hours then stay as they are and can be edited in the dashboard again. Edits in the dashboard to a synced place are overwritten on the next run.

## Dining events

`pnpm --filter @ut-dining/scraper events` keeps the `dining_events` table in step with the food events on [housing.utexas.edu/events](https://housing.utexas.edu/events) (issue #316). Both scraper workflows run it after places. UT's calendar has no feed, so the step reads the upcoming list (up to 5 pages) and each event's page: title, blurb, photo, start and end in Central time (from the page's Google Calendar link, falling back to the date text), location, and the page's own `.ics` link, which the app's Add to Calendar opens.

- Only food events are kept (`src/events/filter.ts`): the Dining, UT Farm Stand and Nutrition & Wellness types (94, 93, 145), a location that matches one of our places, or food words in the title. UT's tags are unreliable (Late Night Breakfast is tagged Job Fair), so type is not enough on its own. A block list drops student advisory committee meetings, Music on the Forty, job fairs, hiring and info sessions. Cancelled events are dropped.
- Locations are matched to `location` rows by name (`matchEventLocations` in `@ut-dining/core`), so the app can link to the place's menu and show how busy it is.
- Rows that ended more than a day ago are deleted, and so are upcoming rows UT took down, but only when the whole list was read.
- `data/events.json` has what was kept and skipped and why. A list page that changed shape or an event page that failed to load makes the run exit 1, and the prod workflow's health issue says so. Without `ENABLE_SUPABASE=true` the run only prints what would change.

## Open data export

`pnpm --filter @ut-dining/scraper export` writes every menu, dish and location to plain JSON and CSV files for the public [EthanL06/ut-dining-data](https://github.com/EthanL06/ut-dining-data) repository. `open-data/README.md` is that repository's README and documents the schema; the workflow copies it over on every run, so change the schema and its docs in the same PR.

| Variable       | Default        | Purpose                                                                 |
| -------------- | -------------- | ----------------------------------------------------------------------- |
| `EXPORT_DIR`   |                | Required. A checkout of `ut-dining-data`, or any folder                 |
| `EXPORT_FROM`  | two days ago   | First menu date as `YYYY-MM-DD`, or `all`                               |
| `SUPABASE_URL` |                | Required                                                                |
| `SUPABASE_KEY` |                | The anon key is enough for the last two days; older menus need the service key because RLS hides them from anon |

It only reads. Each day goes to `menus/YYYY/YYYY-MM-DD.json` and `.csv`. Dishes are stored once in `dishes.json`, keyed by a hash of name, recipe, nutrition and allergens, and the export merges new dishes into the existing file instead of rewriting it, so dishes from menus the database has pruned stay. `dates.json` lists every date in `menus/` and `archive/wayback/`, so the website's /data page can draw its calendar without the GitHub API, which allows only 60 anonymous requests an hour per network. Output is deterministic: a run with no data changes leaves every file byte for byte the same.

`.github/workflows/open-data.yml` runs it after every `Scrape menus` run and pushes a commit when anything changed. It catches up on missed runs: it exports from two days before the data repo's last commit (or two days ago, whichever is earlier), so a failed run or an outage of any length is filled in on the next run as long as the menus are still in the database. Because that can reach past the two days anon RLS allows, it reads with the service key, still SELECT only. It needs the `DATA_REPO_DEPLOY_KEY` secret, a deploy key with write access to `ut-dining-data`. Run it by hand with `from` set to a date or `all` to re-export further back.

`archive/wayback/` in the data repo holds partial menus from before July 27, 2025, rebuilt once from Wayback Machine copies of FoodPro pages (FoodPro itself only keeps about the last two weeks). The export never writes or deletes there.

Pruning old menus from the database must never delete a date newer than the data repo's last commit minus two days, or that day may never be archived.
