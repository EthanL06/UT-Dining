# UT Dining

pnpm + Turborepo monorepo: `apps/mobile` (Expo iOS app), `apps/website` (`utdining.app`), `apps/dashboard` (admin), `apps/scraper` (FoodPro menus), `apps/updates` (update server), `apps/cli` (`pnpm -s admin`), `packages/core` (shared pure logic with Vitest tests next to it), `supabase/` (migrations, edge functions).

Rules that a tool can check are checks, not prose: Biome with the GritQL rules in `biome-plugins/`, TypeScript, Vitest, knip, `make check-ui`, `make check-state`, `make check-repo`, the PR body check, and `scripts/dev/agent-guard.ts`, which stops or asks before risky commands (prod pushes, prod migrations, builds, force-pushes). Their messages name the helper to use instead. Never add a `biome-ignore` without a reason, raise `scripts/dev/ui-rules-baseline.json` or skip a hook to get green. A new rule worth keeping becomes a check; `make check-repo` caps the size of every agent doc and fails on dates, issue numbers and plan files in them.

## Loop

1. `make verify` after every change (about 3 s), then `git push` (the pre-push hook runs the CI checks for what changed). `make check` runs everything, `make` lists targets.
2. Open the doc for the area you touch:

| Touching | Read first |
| --- | --- |
| `apps/website/**` | `apps/website/AGENTS.md` |
| `apps/dashboard/**` | `apps/dashboard/AGENTS.md` |
| `apps/scraper/**` | `apps/scraper/AGENTS.md` |
| `apps/updates/**` | `apps/updates/AGENTS.md` |
| PRs, merges, screenshots, builds, migrations, prod data, Ethan's Mac | `.agents/runbook.md` (one file per flow) |
| App data (hours, force close, links, changelog, pushes) | `apps/cli/README.md` |

## Production and data

- Test against local Supabase (`make db-fresh`: sample menus and edge cases; add new ones to `scripts/dev/sample/data.json`) or hosted dev. Never point a test, build, script or session at production.
- Change app data with `pnpm -s admin`, not the dashboard or SQL. `--dev` is the default. Before any `--prod` write, show Ethan the `--dry-run` output and wait for his OK.
- Pushes reach real phones on every target: show Ethan the exact title and body before `--send`.
- Keys come only from the environment, never chat, a file or a commit. Missing dev keys: name the variables Ethan must add; never fall back to production.
- Migrations stay backwards compatible (the shipped app and dashboard keep running on the new schema). `make db-check` proves it; a deliberate break needs Ethan's OK and the `breaking-migration` label.
- Report build, preview, PR and OTA state from `make status`, never from memory.

## Pull requests

- Branch from `staging` (`<type>-<kebab-description>` or the `claude/...` branch you were given), conventional commits, PRs into `staging`. Only Ethan promotes to `main`.
- Write the body to a file, then run `make pr-open TITLE=... BODY=<file>` on its own. It refuses AI attribution, a body without "Closes #<n>" or "No issue: <why>", and a UI change without a `## Screenshots` section. List new or changed user-facing copy in the body.
- Ask Ethan before each merge, then merge with `make merge-pr`.
- If you change copy, screens, deep links, testIDs, fixtures or env vars, grep `apps/mobile/e2e`, `scripts/qa` and `.github/workflows` and fix them in the same PR.
- What the app or website collects, sends or stores changes the privacy policy (Last Updated date and summary tiles too), and a user-visible change updates the README Features list and any blog post's steps. The PR body check asks for both; answer a false alarm with "Privacy policy: no change, <why>" or "Features list: no change, <why>".

## UI rules (judgment, partly checked)

- One status, one union: `isLoading` + `error` + `data`, `opened` + `editingItem`, or a `null` that means both loading and not found become a discriminated union rendered with a `switch`. State from several queries is a pure view function with a test, like `apps/mobile/utils/homeView.ts`.
- Loading is never the empty state: a skeleton shaped like the content (no spinner, no "No results"), from the view function's `loading` case (`apps/mobile/utils/mapSheetView.ts`).
- No layout shift anywhere: skeletons match what replaces them, images reserve their size, async content gets a fixed or minimum height, a toast or banner never pushes content the user didn't move. Animate `transform`, `opacity` or `scale`. Website CLS stays 0.
- Scroll only when content overflows (`OverflowScrollView`); pin headers outside the scroll view with a divider once it scrolls.
- Reuse `apps/mobile/components/ui`, `apps/website/components/ui` and the dashboard's `components/dashboard`; extend one with a variant instead of a one-off sheet, button, chip, toggle or toast.
- Dates and times are Central (`formatCentral`, `formatCentralDateKey` in `@ut-dining/core`). Tests run in Chicago and Tokyo, so give test instants an explicit offset.

## App copy

The checks catch tech words, em dashes, arrows, hours without a leading zero and lowercase buttons. The rest is judgment:

- Write from the user's side: what they see, do and get. Never how or where something is worked out.
- Lead with what the user gets, once. Name the thing ("Nearby Menus", "your meal plan"), never "this feature".
- A title fits on one line; a body or footer is one or two short sentences; a row subtitle is a fragment with no period. No explanatory subtitles.
- "You" and "we", contractions, calm. An exclamation mark only for a warm moment.
- Privacy is a plain fact ("Your location never leaves your phone."), not a promise.
- Errors say what happened and what to do next; empty states say why and how to fill them.
- Title Case for titles, rows, section headers and buttons; sentence case for prompts, empty states, footers and alerts.

| Where | Do | Don't |
| --- | --- | --- |
| Location Always prompt | **See what's cooking when you walk in** Set location to Always and we'll show the menu when you arrive at a dining hall. | **Allow background location** iOS needs Always access to monitor geofence regions. |
| Refreshing | Getting today's menus… | Syncing menu versions from the server… |
| Empty meal plan | Press and hold a food on any menu to add it here. | No items. |
| Missing menu | UT hasn't posted a menu here for this day. | Error: menu query returned 0 rows. |
