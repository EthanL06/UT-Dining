# UT Dining

pnpm + Turborepo monorepo for the UT Dining iOS app and its services. `CLAUDE.md` imports this file. Each app with its own gotchas has an `AGENTS.md` (`apps/dashboard`, `apps/website`, `apps/scraper`).

This file holds only what no check can catch. Everything that can be checked is: Biome (with the GritQL plugins in `biome-plugins/`), TypeScript, Vitest, knip and the `make check-*` scripts. Their error messages say what to use instead, so read the message and fix the code. Never add a `biome-ignore`, raise a baseline (`scripts/dev/ui-rules-baseline.json`) or bypass a hook to get green; a rule that is wrong for one line gets a `biome-ignore` that says why. When you find a new rule worth keeping, add a check, not prose here: `make check-repo` fails once this file passes its byte budget.

## Loop

1. `make verify` after every change (about 3 s): Biome, comments, state machines, UI rules, copied UI code, repo rules, knip, typecheck and tests of affected packages, then what else this diff needs verified (a skill in `.agents/skills/`, a build, screenshots).
2. `git push` runs the pre-push hook, the CI checks scoped to what changed. `make check` runs everything. `make` lists every target.
3. Flows that happen again and again (merging, OTA vs EAS builds, migrations, prod data, screenshots, simulators on Ethan's Mac, cleanup) are step by step in `.agents/runbook/`, one short file per topic (index: `.agents/runbook.md`). Open the one for your task, follow it, and update it in the same PR when a flow changes.

## Layout

- `apps/mobile`: Expo SDK 58 app (React Native, Expo Router, NativeWind, Drizzle on expo-sqlite as an offline cache, TanStack Query, Zustand on MMKV). Needs a development build, not Expo Go.
- `apps/dashboard`: admin dashboard (Next.js 16, Mantine, Supabase SSR auth) on Vercel.
- `apps/website`: public site, blog, menus, changelog and privacy policy (Next.js 16), a static export on Cloudflare Workers at `utdining.app`.
- `apps/scraper`: FoodPro menu scraper and places sync, plain ESM TypeScript run by Node from GitHub Actions.
- `apps/cli`: `pnpm -s admin`, the dashboard for agents (see Production below).
- `packages/core`: pure domain logic shared by the apps (hours, open/closed status, Central-time dates, sync planning). New logic that more than one app can use goes here, with a Vitest test next to it.
- `packages/supabase`: generated database types (`make db-types`). `packages/food-icons`: UT's allergen and diet icons. `supabase/`: migrations, seed and edge functions.

## Production and data

- Test only against local Supabase (`make db-fresh` loads sample menus and edge cases in about 40 s; new edge cases go in `scripts/dev/sample/`) or the hosted dev project. Never point a test, build, script or session at production.
- Change app data (hours, force close, locations, links, About, changelog, notifications) with `pnpm -s admin` (`apps/cli/README.md`), not the dashboard or SQL. `--dev` is the default. Before any `--prod` write, show Ethan the `--dry-run` output and wait for his OK. Push notifications reach real phones on every target: show Ethan the exact title and body and get his OK before `--send`.
- Keys come only from the environment. Never paste one into chat, a file or a commit. If the dev keys are missing, say which variables Ethan needs to add; never fall back to production.
- Migrations must be backwards compatible, because the shipped app and the deployed dashboard keep running against the new schema. `make db-check` (and CI) proves it; a deliberate break needs Ethan's OK and the `breaking-migration` label.
- Report build, preview, PR and OTA state only from live data (`make status`), never from memory.

## Pull requests

- Branch from `staging`: `<type>-<kebab-description>`, or the `claude/...` branch a cloud thread is given. Conventional commits, PRs into `staging`. Only Ethan promotes `staging` to `main`.
- No AI attribution anywhere: commits (commitlint rejects it), PR bodies, comments.
- The PR body links its issue ("Closes #123") or says "No issue: <why>". A UI PR has a `## Screenshots` section with images inline (both themes for the app), "No visual changes", or the `screenshots` label. The PR body workflow checks this. Open every PR with `make pr-open TITLE=... BODY=<file>` (write the body file first, run it on its own): it runs that check, opens the PR with one REST call and runs `make pr-setup`. New or changed user-facing copy is listed in the body for Ethan to review.
- Ask Ethan before merging. Once he says yes to that PR, merge it with `make merge-pr` (`.agents/runbook/pull-requests-and-merging.md`).
- A change that can affect CI fixes CI in the same PR: grep `apps/mobile/e2e`, `scripts/qa` and `.github/workflows` for copy, screens, deep links, testIDs, fixtures and env vars you changed, and check the affected run before asking to merge. A red `staging` run after your merge is yours to fix.
- Docs stay true in the same PR. A change to what the app or website collects, sends or stores updates `apps/website/content/privacy-policy.md` (and its Last Updated date and summary tiles). A new or changed feature updates the Features list in `README.md`, the blog posts in `apps/website/lib/blog/posts/` whose steps it changes, and the app's `AGENTS.md` or README. Never mention PostHog session replay; it is off.

## Ethan's UI rules

These need judgment, so no check covers them fully.

- State is explicit. When two or more pieces of state together describe one status (`isLoading` + `error` + `data`, a modal's `opened` + `editingItem`, a `null` that means both "loading" and "not found"), use one discriminated union and derive the booleans. When a screen's state comes from several queries, compute it in a pure function that returns a union and has a test (`apps/mobile/utils/homeView.ts`). Render it with a `switch`. `make check-state` catches the common cases only.
- Loading is its own state, never the empty state. Until data has arrived, show a skeleton shaped like the content (never a spinner and never "No results"), decided in the view function's `loading` case with a test (`apps/mobile/utils/mapSheetView.ts`).
- No layout shift, in the app, the website and the dashboard. Skeletons match what replaces them, images reserve their size, async content gets a fixed or minimum height, and a toast, banner or badge never pushes content unless the user caused it. Animate `transform`, `opacity` or `scale`. The website's Lighthouse CLS must stay 0.
- Scroll only when content overflows, and never let content hard-clip under a header or sheet edge: pin the header outside the scroll view and show a divider once it scrolls.
- Reuse shared components (`apps/mobile/components/ui`, `apps/website/components/ui`, the dashboard's `components/dashboard`). Never build a one-off copy of a sheet, button, chip, toggle or toast; extend the shared one with a variant.
- Dates and times are Central, whatever the device's zone. Tests run in Chicago and Tokyo, so give test instants an explicit offset.

## Writing app copy

Every word a user reads: titles, rows, footers, empty and error states, alerts, permission prompts, notifications, onboarding, the website. Read the copy around it and match it.

- No tech talk. Write from the user's side, never the code's: what they see, do and get, in a student's words. No geofences, regions, sync, cache, OTA, servers, database, IDs, error codes, or how and where something is worked out.
- Lead with what the user gets. Say it once. Name the thing ("Nearby Menus", "your meal plan"), never "this" or "these features".
- Short: a title fits on one line, a body or footer is one or two short sentences, a row subtitle is a fragment with no period. Minimal helper copy; no explanatory subtitles.
- "You" and "we", contractions, calm. An exclamation mark only for a warm moment, never in an error.
- Privacy is a plain fact ("Your location never leaves your phone."), not a promise.
- Errors say what happened and what to do next. Empty states say why it's empty and how to fill it.
- Title Case for screen titles, rows, section headers and buttons; sentence case for prompts, empty states, subtitles, footers and alerts. Hours keep leading zeros (`09:00 AM`). No em dashes or arrows.

| Where | Do | Don't |
| --- | --- | --- |
| Location Always prompt | **See what's cooking when you walk in** Set location to Always and we'll show the menu when you arrive at a dining hall. Your location never leaves your phone. | **Allow background location** iOS needs Always access so the app can monitor geofence regions in the background. |
| Refreshing menus | Getting today's menus… | Syncing menu versions from the server… |
| Empty meal plan | Press and hold a food on any menu to add it here. | No items. |
| Missing menu | UT hasn't posted a menu here for this day. | Error: menu query returned 0 rows. |
