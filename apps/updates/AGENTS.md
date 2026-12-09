# apps/updates

Self-hosted Expo update server (Cloudflare Worker + R2) and the publish, rollback and verify scripts. Read the root `AGENTS.md` first and `README.md` here.

- `src/protocol.ts` is shared by the Worker and the scripts and must stay free of Node and Worker APIs. `src/manifest.ts` and `src/client.ts` are Node only. `worker/` has its own `tsconfig.json` with `@cloudflare/workers-types`.
- Never put a private key in the Worker, a file in the repo or a log. Signing happens in `scripts/` with `OTA_PRIVATE_KEY_*`.
- Never publish to `production` from a PR or a cloud session without Ethan's OK: it reaches every App Store install on that runtime. Show him `make ota-publish CHANNEL=production ARGS="--production --dry-run"` first.
- Changing the key layout in R2, the asset URL shape or the response format breaks App Store builds already in people's hands. Add, don't rename.
- Test changes with `pnpm --filter @ut-dining/updates test`, then end to end against `wrangler dev` with `OTA_URL=http://localhost:8787` and `make ota-verify`.
