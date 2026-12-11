# apps/scraper

FoodPro menu scraper, places sync (`src/places/`) and dining events, run by Node from GitHub Actions. `README.md` here explains a run.

- Never bump `menu.updated_at` for an unchanged menu: phones download a day again whenever it changes, which once cost about 1.3 GB of egress a day. `insert_location_and_menus` only stamps `scraped_at` when the content hash matches.
- It writes only with `ENABLE_SUPABASE=true`, and only point that at the local `http://127.0.0.1:` API from `make db-status`. Without it a run is a dry run into `data/*.json`.
- A parser change gets a test built from a saved FoodPro or UT page snippet, never a live request. To check one against real history, replay saved runs before and after it (`make raw-pages`) and diff the JSON.
- "No Data Available" means UT posted no menu and is never a failure; keep `src/health.test.ts` passing so a real layout change still opens the `scraper-health` issue.
- `open-data/README.md` is the public data repo's README and schema: keep it in step with `src/export/build.ts`.
- The daily production scrape only runs from `main`; `scraper-dev.yml` scrapes into hosted dev on pushes to `staging`.
