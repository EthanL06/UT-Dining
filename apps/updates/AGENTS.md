# apps/updates

Self-hosted Expo update server (Cloudflare Worker + R2) and its publish, rollback and verify scripts. `README.md` here has the setup.

- Signing happens only in `scripts/` with `OTA_PRIVATE_KEY_*`. Never put a private key in the Worker, the repo or a log.
- Never publish to `production` from a PR or a cloud session without Ethan's OK: it reaches every App Store install on that runtime. Show him `make ota-publish CHANNEL=production ARGS="--production --dry-run"` first.
- Changing the R2 key layout, asset URL shape or response format breaks App Store builds already on phones. Add, don't rename.
- Test with `pnpm --filter @ut-dining/updates test`, then against `wrangler dev` with `OTA_URL=http://localhost:8787` and `make ota-verify`.
