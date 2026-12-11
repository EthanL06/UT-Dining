# Mobile builds and updates

Decide with one question: did the iOS fingerprint change? It changes with native dependencies, config plugins, native parts of `app.config.js` or `eas.json`, the root `patches/` folder and `DEV_UPDATES`.

- `APP_VARIANT` unset is the App Store app (channel `production`, runtime `appVersion`, prod Supabase). `development` and `preview` are **UT Dining (Dev)** (dev Supabase, runtime `fingerprint`, channel `staging`). They never share an update.
- JS-only change: no build. A `staging` merge publishes to channel `staging`, a PR to `pr-<n>` with a QR comment; Ethan opens it from QA Menu > PR Previews. Never call a PR ready to try until its preview shows there. If one is missing, rerun the PR's newest Mobile preview run.
- Fingerprint changed: `mobile-preview.yml` starts a dev build on GitHub (`ios-build.yml`); the PR gets the install link. Tell Ethan to install it. A head that only merges `staging` starts no build; the next push or the `dev-build` label does. Start one by hand: `gh workflow run ios-build.yml --ref staging -f profile=preview -f ref=<sha> [-f pr=<n>]`.
- iOS builds run on GitHub's free macOS runners, not the EAS plan's 15 builds a month, and never on Ethan's Mac. A build stops early when the profile's EAS environment lacks `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` or `EXPO_PUBLIC_POSTHOG_API_KEY`.
- App Store builds come only from `main` or a `v*` tag through `release.yml`, waiting for Ethan in the `app-store` environment. A test build from `staging` (submit off) also needs his OK: `gh workflow run ios-build.yml --ref staging -f profile=production -f ref=staging`. Run one before the first release after a change to `scripts/ci/ios-build.sh`, `ios-device-sign.sh` or `ios-eas-creds.mjs`.
- Code that touches a native module added after an App Store version (widgets, Live Activity, share, quick actions) checks the module exists first: App Store apps take updates for the same `appVersion`.

## Production updates

- Never publish to `production` from a branch. With Ethan's OK, from `main`: `gh workflow run ota-production.yml --ref main -f message="fix: ..." -f dry_run=false` (self-hosted server, waits in `app-store`, uploads source maps, starts release health).
- App Store versions older than the self-hosted switch still check EAS Update: `npx eas-cli@latest update --channel production --environment production --platform ios` in `apps/mobile`, then `make ota-sourcemaps` with `HOG_PERSONAL_API_KEY` and `HOG_PROJECT_ID` set, then `gh workflow run release-health.yml --ref main`.
- `make ota-rollback` lists or rolls back a channel, `make ota-verify` fetches one like a phone does. Expo's free plan caps update users a month; past it, urgent fixes go through the App Store.
