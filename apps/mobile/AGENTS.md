# apps/mobile

Expo SDK 58 iOS app (Android builds but is not tested). The code has no comments, so this file holds what the code can't say: how data moves, and gotchas that cost real time. Lint covers the import rules (Text, Image, haptics, Supabase, SQLite, icons, dates, shared controls, scroll views); follow its messages.

## Data flow

1. Supabase is the source of truth. The anon role reads menus from 2 days ago to 3 days ahead (Central); other days come through the read-only `get_menu_calendar()` and `get_menu_day(date)` functions, so the 2.0.0 app never starts downloading 90 days. Never widen that policy.
2. `hooks/useMenuSync.ts` runs `syncMenuData` (`utils/queries.ts`) on launch, focus and every 30 minutes. Whether to sync and which days to fetch is decided in `@ut-dining/core` (`decideSync`, `planMenuDays`), where it has tests.
3. `services/database/sync.ts` writes rows into SQLite (Drizzle, `services/database/schema.ts`). Menu days are fetched only when their version changed. `services/database/sync.test.ts` runs it against in-memory SQLite; extend it when you change `sync.ts`.
4. Screens read only SQLite, through TanStack Query hooks in `hooks/`. The sync invalidates every query except `menuSync` and `menuDayDownload` after each write. A new table goes into the sync, never into a screen query, so the app keeps working offline.
5. Device state is Zustand in `store/`, persisted to MMKV. Favorites are in SQLite, keyed by item name plus location name.
6. The menu date strip covers every day in the calendar. Days the sync doesn't keep download on demand (`hooks/useMenuDayDownload.ts`, `menuDaySource` in core). `menuDayStatus` in `utils/menuList.ts` keeps the skeleton until the picked day's rows are there, and a day the calendar says has no menu goes straight to "No menu for this day". Whenever the calendar says a place has a menu but SQLite has none of its rows, the day downloads again: a sync racing a download used to delete the downloaded day for good.

## Where things are

- `app/`: Expo Router routes. `(tabs)/` is Home, Map, Notifications, Settings; `location/[location].tsx` a hall menu, `location_generic/` a place without a menu, `food/[food].tsx` one item.
- `app/e2e-setup.tsx`: dev-only deep link `ut-dining://e2e-setup?...` that skips onboarding and fakes state for Maestro and screenshots (theme, status, freshness, broken parts, clock, sort, sheets, allergies, onboarding step). Its query parameters are the list.
- `components/ui/`: the shared controls; build from them and add a variant there rather than styling one in a screen. Sheets are built from `components/sheets/SheetParts.tsx`.
- `app/(tabs)/settings/admin/`, `components/admin/`, `services/admin/`: hidden admin tools (long-press the version in Settings), with their own Supabase client so the rest of the app stays anonymous. Every screen is wrapped in `AdminGate`. See "In-app admin tools" in `.agents/runbook.md`.
- `components/qa/`, `app/(tabs)/settings/qa.tsx`: the dev-only QA Menu. Features that are hard to reach get a QA toggle there (Break a Part, Always Show Skeletons, Offline and Old Menus, Status Toast, Live Activity).
- `drizzle/`: generated cache migrations. Change `schema.ts`, then `npx drizzle-kit generate` here.
- `e2e/`: Maestro flows and fixtures (`e2e/README.md`).

## Gotchas

- Dark mode is the in-app Settings switch, not the system setting. Check every UI change in both themes.
- Never pass `className` to a Reanimated or `createAnimatedComponent` view: NativeWind does not style those, so the view loses its size and background. `PressableScale` puts width in `containerStyle` for that reason.
- `@expo/ui` SwiftUI controls size themselves a frame after mount, so give one a `minHeight` equal to its natural size (92 / 3 pt for the segmented control) or it jumps.
- Accessibility tree, which Maestro also reads: a `Link.Trigger` on a zoom-opened screen, or any touchable with its own `accessibilityLabel`, hides every button inside it. Keep the accessible touchable and its buttons outside (`components/mealPlan/PlanRow.tsx`, `components/MealStrip.tsx`). Release builds merge a touchable's texts into one label, so flows match `'Name(,.*)?'`. Keep `testID`s when restyling.
- A list under a native large title or search bar must be the screen's root view and a `FlatList` or `ScrollView`, not a `FlashList`, or the header never collapses (PR 172).
- `patches/` holds native fixes that ship only with a build: `expo-router` (mount the zoom view after the screen so headers track scrolling), `react-native-screens` (restore the navigation bar after a cancelled zoom swipe-back; only a real device shows the late inset), `expo-quick-actions` (keep a cold-start action until JS reads it). Re-check each on every bump of its package. Maestro can't drive a cancelled swipe; XCUITest `press(forDuration:thenDragTo:withVelocity:thenHoldForDuration:)` from x = 2 pt can.
- Bottom-of-tab scroll views use `contentInsetAdjustmentBehavior="automatic"` plus only `SHEET_CONTENT_GAP`; adding the tab bar height again leaves empty space.
- Haptics fire only when something commits: `selection` when a choice changes, `success` on add, `remove` on removal, `error` when a refresh fails; plain navigation has none.
- `log.error` also reports to PostHog in release builds; use `log.warn` for expected failures such as being offline.
- One broken part never takes down a screen: wrap new optional UI in `SectionBoundary` (`components/ui/SectionBoundary.tsx`), and keep risky work inside the wrapped component, because a hook that throws can't be caught.
- New skeletons are built from `components/ui/Skeleton.tsx` and honor `useForcedSkeletons()`.
- Widgets and the Live Activity (`widgets/`) run in the widget extension's own JS runtime: a `'widget'` function may use only its `props`, `env` and `@expo/ui/swift-ui` globals, with no hooks, imports or outside values. `env.colorScheme` is always `light` in a Live Activity, so the Lock Screen uses hierarchical styles and a real tint color (#352). Code that touches a native module added after 2.0.0 (widgets, Live Activity, share, quick actions) checks the module exists first, because the App Store app takes OTA updates for the same `appVersion`.
- Pure rules live in tested files under `utils/` (`nearbyAlerts`, `inbox`, `mapPlaces`, `menuFreshness`, `serviceStatus`, `statusToastPosition`, `ratingPrompt`, `widgetTimeline`, `closingActivity`, `shareContent`, `shareLink`, `quickActions`). Change the rule there with its test, then the UI.
- Nearby Menus uses iOS region monitoring, never continuous tracking, and asks for Always location only after the person turns it on. Jester and Kinsolving are dorms, so it notifies only on a real arrival.
- Vitest runs pure helpers only (nothing that imports React Native, Expo or MMKV), in Chicago and again in Tokyo.

## Dev app, PR previews and OTA updates

- `APP_VARIANT` unset is the App Store app (`com.ethanl06.ut-dining`, channel `production`, runtime `appVersion`, prod Supabase). `development` and `preview` are **UT Dining (Dev)** (`com.ethanl06.ut-dining.dev`, dev Supabase, runtime `fingerprint`, channel `staging`). They can never share an update.
- OTA updates are on in the dev app only with `DEV_UPDATES=1` (the `preview` profile and `scripts/ci/mobile-preview.sh`). Local, simulator, E2E and screenshot builds leave it unset so a test never runs JS from staging. It is part of the fingerprint.
- `fingerprint.config.cjs` skips `extra.gitCommit` and hashes the root `patches/` folder, so a native patch never ships as an OTA update to builds without it.
- `mobile-preview.yml` publishes `staging` pushes to channel `staging` and each PR to `pr-<n>` with a QR code for `ut-dining-dev://preview/<n>`; the QA Menu lists previews. When native code changed it starts a `preview` build (the free plan has 15 iOS builds a month), except for bot PRs and heads that only merge `staging`.
- A change to native dependencies, config plugins or native parts of `app.config.js` needs a new build installed before its updates apply or anything can be verified.

## Verifying

- `make verify`, then the verifier-mobile skill on a Simulator (macOS), `make e2e SIM=<UDID>` for Maestro, `make ios-app` for a release simulator app.
- The dev client's floating Tools button covers the food screen's top-right icons; turn it off in the dev menu before tapping there.
