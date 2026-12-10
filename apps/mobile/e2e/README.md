# Mobile E2E tests (Maestro)

End-to-end flows for the iOS app, written for [Maestro](https://docs.maestro.dev). They drive the development build of `com.ethanl06.ut-dining.dev` on the iOS Simulator against local Supabase.

## Run

Needs macOS with Xcode, Docker, Maestro (`curl -fsSL https://get.maestro.mobile.dev | bash`, which needs Java 17+) and a simulator with the development client installed (`make ios`). `make doctor` checks all of this.

```sh
make db-up
make e2e SIM=<UDID or name>
make e2e SIM=<UDID> ARGS=apps/mobile/e2e/flows/favorites.yaml
make e2e SIM=<UDID> ARGS="--include-tags smoke"
make e2e SIM=<UDID> ARGS="--shards 3 --retry-failed"
make e2e-fixtures SIM=<UDID>
make clean-sims
```

`make e2e` runs `scripts/qa/mobile-e2e.sh` (also `pnpm e2e:ios`), and `ARGS` passes straight through to it. `make clean-sims` deletes shard clones a cancelled run left behind.

`scripts/qa/mobile-e2e.sh` loads the fixture menus into local Supabase (`scripts/qa/e2e-load-fixtures.ts`), points `apps/mobile/.env.local` at it, boots the simulator in light appearance, starts Metro when it is not running, runs Maestro, and stops what it started. The JUnit report, screenshots and Maestro logs go to `.context/maestro/<time>/`. Pass `--release` when the simulator has a release build of the dev bundle id instead of a development client. Pass `--shards <n>` to split the flows across n simulators at once: the extra ones are clones of `--sim` with the app already installed, and the script deletes them when it finishes. Each simulator needs about 2 GB of free RAM.

It refuses to run unless `supabase status` reports a `http://127.0.0.1:` API URL, so fixtures never reach the hosted projects.

## Test data

`fixtures/menus.json` defines menus for J2 Dining from yesterday to three days ahead (Central time). `scripts/qa/e2e-fixtures.ts` turns it into the scraper's upload shape, and `scripts/qa/e2e-load-fixtures.ts` sends that through the same `insert_multiple_locations_and_menus` function the scraper uses. It replaces any J2 menus on those days and is safe to run again.

`fixtures/base.json` is a snapshot of what the anon role reads from the seeded tables (locations, location types, app information, notifications). Refresh it after a change to `supabase/seed.sql` or to those tables' columns.

| Item | Where |
| --- | --- |
| Maestro Veggie Burger, Maestro Grilled Chicken | Maestro Grill, every meal and day |
| Maestro Garden Salad, Maestro Tofu Bowl | Maestro Greens, every meal and day |
| Maestro Breakfast Tacos | Maestro Grill, Breakfast only |
| Maestro Tomorrow Special | Maestro Grill, tomorrow only |

## Flows

| Flow | Checks |
| --- | --- |
| `onboarding.yaml` | Onboarding steps, Not Now on both permission steps, Start Exploring lands on Home, a relaunch skips onboarding |
| `location-menu.yaml` | J2 menu shows categories and items, a category collapses and expands |
| `menu-search.yaml` | Search narrows the menu, a miss shows the empty state, Cancel clears it |
| `menu-meals-and-dates.yaml` | The meal picker switches menus, and the week strip (`menu-day-<offset>`) loads tomorrow's menu |
| `food-details.yaml` | A food opens nutrition and allergens |
| `save-hold-and-select.yaml` | Press and hold on a food adds it to the meal plan, Select Multiple adds several foods at once, and Reset empties the plan |
| `favorites.yaml` | The heart on a food and press and hold add favorites, press and hold removes them |
| `meal-plan.yaml` | Press and hold and the chef hat add to the meal plan; press and hold and − at one serving remove, and Undo brings an item back |
| `settings.yaml` | Dark mode switch, Refresh Menus, Favorites quick link |
| `filters.yaml` | Hiding soy removes the soy foods from the J2 menu, and Reset brings them back |
| `no-menu-location.yaml` | Search opens a place without a menu, which shows Directions and Hours |
| `map.yaml` | The map sheet filters to dining halls, opens J2's place card and its menu, and closes the card |
| `tabs.yaml` | Every tab by its `testID` (`home-tab`, `map-tab`, `notifications-tab`, `settings-tab`, `search-tab`), with the search tab last because opening it collapses the other tabs |
| `tab-swipe.yaml` | Swiping left and right moves between Home, Map, Notifications and Settings in tab bar order, stops at Settings, a drag on the map itself only pans it while its screen edges switch tabs, and the edge swipe back from a menu still returns Home |
| `search.yaml` | The search tab finds a food on today's menus and opens it, and a miss shows the empty state |
| `meal-strip.yaml` | When a dining hall is serving a meal, the strip opens its menu, and its x hides it after a relaunch. Skipped when no meal is being served at run time |

Every flow except `onboarding.yaml` starts from a clean install on Home (`subflows/start.yaml`: clear state, open Metro, skip onboarding). It opens `ut-dining://e2e-setup`, which marks onboarding done only in the dev bundle id (`com.ethanl06.ut-dining.dev`) and then goes Home. iOS asks to open the link in the app; the subflow keeps tapping Open while that prompt is up, because on a cold CI simulator it can appear late or swallow the first tap. Flows tagged `smoke` are the short set.

## Regression QA (`make qa`)

`apps/mobile/e2e/qa` holds flows for bugs agents fixed by hand in the Simulator, so they stay fixed. They run on the sample data from `scripts/dev/sample/data.json` (the same as `make db-fresh`) at fixed Central times, so the result does not depend on the hour or the Mac's time zone.

```sh
make qa SIM=<UDID>
make qa SIM=<UDID> ARGS=apps/mobile/e2e/qa/central-time.yaml
make qa SIM=<UDID> ARGS=--fixture-server
make qa SIM=<UDID> ARGS=--affected
make qa SIM=<UDID> ARGS="--build-app --affected"
```

`make qa` is `scripts/qa/mobile-e2e.sh --suite qa`: it loads the sample data into local Supabase (`scripts/dev/sample/load.ts`), or, with `--fixture-server`, serves it from `scripts/qa/e2e-fixture-server.ts <port> sample` and starts its own Metro with `EXPO_PUBLIC_SUPABASE_URL` pointed there (pass a `--port` no other Metro uses). A development bundle reads `apps/mobile/.env*` files over the shell environment, so while that Metro runs the script writes the fixture values to `apps/mobile/.env.development.local` (the file that wins) and deletes it on exit. It refuses to start when that file already exists. A Metro on port 8081 in the same worktree also picks it up until the run ends.

`--affected` (or `--affected=<base>`) runs only the flows that cover the files changed since `origin/staging`. `scripts/qa/qa-affected.ts` holds the map from paths to flows: a changed flow runs itself, `utils/date.ts` runs the Central time, hours and no-menu flows, `components/map/` the map flows, and so on. A file under `apps/mobile`, `packages/core`, `scripts/qa` or the sample data that no rule covers runs the whole suite; tests, docs and other apps run nothing, and the script exits before it touches a simulator. When you add a flow, add a rule for the files it covers.

`--build-app` is the fast path. It builds a release app of the worktree with `scripts/qa/ios-sim-app.sh` (the native build and Metro cache are reused, so a JS change rebuilds in a couple of minutes), installs it, and runs without Metro or the dev client, so no launch waits on a bundle. The app is built pointed at a fixed fixture port (54339 for `qa`, 54338 for `e2e`), and every run of that suite on the Mac shares one fixture server there. The server rebuilds its data when the Central date changes and exits after 20 minutes without requests. The first run on a new native key does a full Xcode build. Every run also turns on Reduce Motion on its simulators, so flows don't wait on animations.

Dev client launches go through `subflows/dev-client.yaml`: the launch link turns off the Expo dev menu and its floating Tools button (`__expo_disable_auto_launch=1&__expo_disable_fab=1`), and the subflow taps Reload or opens the link again when a slow Mac drops the bundle load. That mode leaves the shared local Supabase untouched.

The clock: `subflows/start-at.yaml` opens `ut-dining://e2e-setup?clock=HH:MM`, which sets the dev app's clock to that Central time on today's Central date (`days=N` moves the date). It patches `Date` in the dev bundle only (`apps/mobile/utils/qaClock.ts`), keeps running from there, and survives a relaunch, so a flow can step through times with `subflows/set-clock.yaml`. Start flows with `PERMISSIONS: unset` to see the iOS permission prompts, and `RATING: 'on'` to keep the rating prompt armed.

| Flow | Guards |
| --- | --- |
| `central-time.yaml` | At 8:30 PM Central (already the next day in UTC): Good Evening, J2 open until 9:00 PM, JCL opens tomorrow at 11:00 AM, Kins temporarily closed, Today and Tomorrow show their own Chef's Table dish, Yesterday label (PRs 98, 104) |
| `hours-and-greeting.yaml` | Wendy's 00:00 to 04:00 range at 2 AM, Gabriel's open until 11:59 PM, Good Morning until noon (PRs 98, 118) |
| `permissions-onboarding.yaml` | Onboarding asks for notifications only when Turn On is tapped, and location never unless Nearby Menus is turned on (PR 98) |
| `permissions-map.yaml` | Home asks for nothing; the Map tab asks for location when opened (PR 98) |
| `settings-permissions.yaml` | Settings shows Off, asks, and refreshes to On (PR 98) |
| `colloquial-names.yaml` | With colloquial names on, the map opens Jarket's Details, map search finds Wendy's by its location name, and search finds Jendy's (PRs 98, 106) |
| `past-day-and-selection.yaml` | Changing the day or the meal ends Select Multiple; a past day offers favorites only (PR 98) |
| `no-menu-days.yaml` | A day UT never posted and a hall on break show No menu for this day instead of another day's food (PR 105) |
| `missing-screens.yaml` | A missing place or food shows a message, not a blank screen or an endless spinner (PRs 98, 99) |
| `map-sheet.yaml` | The map sheet never shows No places match while loading, lists places without a pin, and hides the locate button when tall (PRs 118, 127 rule) |
| `rating-prompt.yaml` | The rating prompt waits for a third launch at least three days after the first (PR 118) |

Not covered by Maestro: a notification tapped while the app was closed (needs a real push), and "scroll only on overflow" (Maestro cannot see bounce). Both stay with manual QA.

CI: add the `qa` label to a pull request, or run Mobile QA from the Actions tab. `.github/workflows/mobile-qa.yml` builds the release app, serves the sample data from the fixture server and runs the suite with `--retry-failed`. It is optional, never a required check. The runner's time zone is UTC, so the Central time flows also catch device time zone bugs there.

## Writing flows

- Match on visible text when it is stable. For icon buttons, use the `testID` on the component (`back-button`, UIKit's `BackButton` on screens with a native header, `home-favorites-button`, `home-meal-plan-button`, `food-favorite-button`, `food-meal-plan-button`, `food-liked-button`, `food-not-for-me-button`, `meal-checkin-dismiss`, `menu-day-1`, `select-done-button`, `select-add-meal-plan-button`, `settings-dark-mode-switch` and others).
- Some UI depends on the real clock, so a flow can pass at night and fail at dinner. After a meal ends, Meal Plan shows a "How was dinner?" card (`meal-checkin-card`) that repeats dish names, and while a meal is on, Home shows the meal strip. A flow that matches dish names on Meal Plan dismisses the card first (`meal-plan.yaml`).
- Use the fixture items, never scraped menus, so a flow does not depend on what UT serves that day.
- Run one flow with `maestro test <file>` while you write it, and `maestro studio` to inspect the screen.

## CI

`.github/workflows/mobile-e2e.yml` runs the suite on GitHub macOS runners: one job builds the release simulator app (or finds it in the cache), then four jobs split the flows (two on pushes to `staging`, each running two groups, so a background run holds at most two of the five macOS runners the free plan allows at once), and a `Maestro on iOS` job reports the combined result. It runs on every push to `staging` that changes the app or its tests (nobody waits on those; a newer push queues behind the running one, and pushes in between are skipped), on pull requests from `staging` into `main`, and by hand from the Actions tab.

The promotion PR reuses the staging result instead of running again. The `Check for app changes` job hashes every file that can change what the flows see (the app, `packages/core`, `packages/food-icons`, `patches`, the root `package.json`, lockfile and workspace file, `.node-version`, `scripts/qa`, `scripts/dev/sample`, this workflow and its build action) at the PR's merge commit. A green push run on `staging` uploads an `e2e-passed-<that hash>` artifact, kept 30 days; when one exists for the same hash, the promotion check passes in about a minute and links that run. When none exists (the staging run failed or is still going, or `main` has files `staging` doesn't), the suite runs on the PR, and the build job downloads the app the staging run built (`ios-release-app-<hash>` artifact) instead of building it, because a PR into `main` can't read caches saved on `staging`. `scripts/ci/find-artifact.sh` finds both artifacts, and only accepts ones from push or workflow_dispatch runs of this workflow on `staging` in this repository. If the staging run was still going when the PR opened, re-run the PR's check once it is green. A dispatch with `reuse_from` set to a branch does the same against that branch's runs. macOS runners have no Docker, so the app points at `scripts/qa/e2e-fixture-server.ts` and each job runs `mobile-e2e.sh --release --fixture-server --retry-failed <its flows>`, which runs any failed flows once more in a fresh Maestro session. The runner is slow and its XCTest driver sometimes dies, so one retry keeps those from failing the check; a flow that fails twice is a real failure. A flow that passes only on the retry shows up as a "Flaky" warning on the run, so fix it instead of letting the retry hide it. The shards are balanced by how long each flow takes on the runner (about 9 minutes of flows each, measured on run 47378299942): `SHARD_1_FLOWS`, `SHARD_2_FLOWS` and `SHARD_3_FLOWS` in the workflow name theirs, and shard 4 runs every other flow, so a new flow lands there until you move it. Move a flow when shard 4 grows past the others; before December 2026 the catch-all shard held 12 of 18 flows and took twice as long as the rest. When Maestro stops before any flow finishes (its XCTest driver did not start within `MAESTRO_DRIVER_STARTUP_TIMEOUT`), `--retry-failed` starts the whole shard once more instead of failing it. The fixture server answers the Supabase REST reads the app makes (`select`, `eq`, `in`, `order`, `offset`, `limit`) from `base.json` and `menus.json`, with the same rows and columns local Supabase returns, plus the `sync_versions`, `dish_scores`, `get_menu_calendar` and `get_menu_day` RPCs the menu sync calls. The app reads menu files from the website only on the dev and production backends, so against the fixture server it always takes the RPC path. If the app starts using another table, filter or RPC, add it to the server, or the CI run fails with a 400 or 404 from it and the app stays on "Can't load menus yet".

To run the same thing on a Mac without Docker, build the app with `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54331` and pass `--fixture-server`.

The release app build is `scripts/qa/ios-sim-app.sh` (`make ios-app`), wrapped with caches in `.github/actions/ios-sim-app` for this workflow and the screenshots workflow. It builds arm64 only and keeps the pure native shell (`SKIP_BUNDLING=1`) in `.context/ios-shell/<native key>/`, shared across worktrees via the repo common dir (or `IOS_SHELL_DIR`). `scripts/qa/ios-cache-keys.mjs` computes the native key from the Xcode version, `app.config.js`, icons, certs, `patches/` and only the native iOS packages in `apps/mobile`'s dependency closure, so JavaScript, test, doc and other-app lockfile changes reuse the native shell. Otherwise the script clones the saved shell (APFS copy-on-write on macOS) and runs `scripts/qa/ios-bundle-swap.mjs` for one single Metro pass that produces `main.jsbundle` (Hermes bytecode via `hermesc -Og`), assets, `EXUpdates.bundle/app.manifest` and `EXConstants.bundle/app.config`. In CI, `scripts/ci/mobile-affected.mjs` gates `mobile-e2e.yml`, `mobile-screenshots.yml` and `mobile-preview.yml` from a sparse checkout and the GitHub compare API, before the full checkout and `pnpm install`, so non-mobile, test-only and doc-only diffs skip the build; a cache hit on `app-key` skips `pnpm install` and bundling too. Locally, `.context/ios-app-cache` skips repeat swaps when nothing changed, and `make ios` (`scripts/dev/ios.sh`) reuses an already-installed or cross-worktree cached development client when the dev-client native key matches. EXPO_PUBLIC_* values are read at bundle time, so build with the same ones the run needs.

What keeps those steps short:

- Metro's transform cache is kept in `.context/metro-cache/<hash of the EXPO_PUBLIC_* values>` (shared across worktrees; `METRO_CACHE_DIR` overrides) and cached in CI by mobile's scoped lockfile hash and the Babel and Metro config, so a rebuild transforms only the files that changed. The values are in the folder name because Babel inlines them and Metro's cache key does not include them.
- `scripts/qa/ios-bundle-swap.mjs` runs Metro once and emits `main.jsbundle`, assets, `EXUpdates.bundle/app.manifest` and `EXConstants.bundle/app.config` from that single pass in parallel with `hermesc -Og`, eliminating the duplicate Metro run that `expo-updates`'s `createUpdatesResources.js` previously performed.
- The full build links the precompiled Expo modules that ship inside their npm packages (`EXPO_USE_PRECOMPILED_MODULES=1`, the release flavor), so Xcode compiles only the other pods and the app. `EXPO_USE_PRECOMPILED_MODULES=0` builds them from source. With `USE_CCACHE=1` the C, C++ and Objective-C compiles go through ccache wrappers passed as `CC` and `CXX`; the React Native wrappers that `pod install` sets left the CI cache empty, most likely because they read `CCACHE_BINARY` from the environment, where Xcode never puts it, and fall back to plain clang. The build log prints Xcode's timing summary and the ccache statistics.
- Alerts are dismissed once per theme rather than after every screen, which saved about 10 seconds a screen. With `--sim <UDID>,<UDID>`, `mobile-screenshots.sh` writes one flow per theme and runs light and dark on two simulators at once. That helps on a Mac with spare cores. CI keeps one simulator: on the 3-core runner two simulators starved each other, and Maestro's `clearState` reinstall timed out after 6 minutes.
- In a cold build, Xcode's timing summary showed C, C++ and Objective-C compiles (856 files, the part ccache now caches) and the asset catalog (3 tasks, about 35 CPU-minutes) as the largest costs.

## Screenshots

`apps/mobile/e2e/screenshots.txt` lists the screens to capture, one per line: a name, the deep link path opened as `ut-dining://<path>` (no path means Home), then a Maestro text regex that only that screen shows. The screenshot waits up to 20 seconds for that text, so a deep link handled late can't capture Home instead (that happened to `settings-light` once). `scripts/qa/mobile-screenshots.sh` (or `make screenshots SIM=<UDID>`) generates a Maestro flow that opens `ut-dining://e2e-setup?theme=light|dark` to skip onboarding, pick the theme and clear the allergy list, then screenshots each screen in both themes into `.context/screenshots/<name>-<theme>.png`.

Screenshots for a PR come from the Mac Simulator by default, through `make pr-screenshots PR=<n> SCREENS="home map"` (`scripts/qa/pr-screenshots.sh`). It leases a simulator clone of its own (`scripts/dev/sim-lease.sh`), so parallel threads never wait on each other or touch Ethan's simulators, runs Metro on port `8090+slot` against local Supabase (or `--fixture-server` on `54340+slot`), pushes the images to `assets/pr-<n>` as a fast-forward commit and rewrites the section between `<!-- ios-screenshots:start -->` and `<!-- ios-screenshots:end -->` in the PR body with an inline light and dark table (`scripts/qa/pr-screenshots-body.ts`). When it is not on a Mac, when every slot stays busy for `--wait` seconds (default 300) or when no simulator has the development build, it adds the `screenshots` label instead. When the Mac is offline, or someone asks for it, add the `screenshots` label to the pull request (`scripts/qa/pr-screenshots.sh <n> --ci`), and `.github/workflows/mobile-screenshots.yml` runs the same script on a GitHub macOS runner against the fixture server. It runs again on each push while the label stays on, and only for PRs that touch `apps/mobile`, `packages/core`, the lockfile or the screenshot scripts. It also runs after every push to `staging` that touches the app, writing to `assets/staging`, so a break after merging shows up without blocking a PR. It force-pushes the images to the orphan branch `assets/pr-<number>` (with both `vercel.json` files) and writes `index.md` there: a light and dark table, also in the run summary, and embeds the same table in the PR body. Read it from `https://raw.githubusercontent.com/EthanL06/UT-Dining/assets/pr-<number>/index.md`. Add a line to `screenshots.txt` for each screen a PR changes. Screens that need taps first (the food screen, sheets) are not covered; add a Maestro flow with `takeScreenshot` for those.

`e2e-setup` closes any open sheet, and takes `allergies=milk,soy,vegan` (allergen and diet keys) to set the allergy list, which every other `e2e-setup` link clears, and `sheet=allergies` or `sheet=filters` to open that sheet on Home. The allergy screens sit together in `screenshots.txt`, right before the error screens, so no other screen shows the warnings.
