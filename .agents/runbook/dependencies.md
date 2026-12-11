# Dependencies

- Renovate (`renovate.json`) owns version bumps: change its rules instead of closing its PRs. Shared versions go in the `catalog:` of `pnpm-workspace.yaml`.
- Expo SDK packages move only with `npx expo install expo@^<sdk> && npx expo install --fix` in `apps/mobile`, then `npx expo-doctor`. `typescript` stays on 6.x for Expo tooling; typechecks run TypeScript 7 through `tsgo`.
- `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml` ignores advisories that can't reach users; remove each once its parent ships the fix. The `@xmldom/xmldom` override stays on 0.8: Expo's plist parser calls it without a mimeType, which 0.9 rejects, so `expo prebuild` fails.
- `patches/` holds native fixes that ship only with a build (`expo-router`, `react-native-screens`, `expo-quick-actions`). Re-check each on every bump of its package.
- Widgets and the Live Activity (`widgets/`) run in the widget extension's own JS runtime: a `'widget'` function uses only its `props`, `env` and `@expo/ui/swift-ui` globals, no hooks, imports or outside values. `env.colorScheme` is always `light` in a Live Activity.
- New dev scripts go in `scripts/dev/`, run on macOS bash 3.2, and get a Makefile target with a `make help` line. `make db-up` picks free ports into `supabase/.env`; read URLs from `make db-status`, never edit `supabase/config.toml` ports.
- Settings that live in two places: a new variable in `apps/*/.env.example` is also set where that app runs (Vercel for the dashboard, the EAS environment for mobile, repo secrets for the scraper, the `--var` list in `website-deploy.yml` for the website). Auth or API settings changed in `supabase/config.toml` are also changed in the hosted dev and prod dashboards.
