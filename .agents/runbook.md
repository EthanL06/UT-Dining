# Runbook

Flows that come up again and again, one file per topic. Open only the one for your task. Steps are commands and checks; how a feature works is in its code and tests, not here.

- [Pull requests and merging](runbook/pull-requests-and-merging.md): branch, `make pr-open`, `make pr-ready`, `make merge-pr`, promotions.
- [Screenshots](runbook/screenshots.md): `make pr-screenshots` (CI from the cloud, a leased simulator on the Mac), web images with `make pr-setup IMAGES=`.
- [Status and cleanup](runbook/status-and-cleanup.md): `make status`, the live snapshot, `make cleanup`.
- [Ethan's Mac](runbook/ethans-mac.md): simulator leases, worktrees, agent permissions, `make qa`.
- [Mobile builds and updates](runbook/mobile-builds-and-updates.md): OTA update or new build, GitHub iOS builds, App Store builds, production updates.
- [Database](runbook/database.md): migrations on dev and prod, size and retention, backups and restore, rate limits.
- [Production operations](runbook/production-operations.md): prod data changes, edge functions, scheduled scrapes and Vault, pushes, feature switches, monitoring secrets, load tests.
- [Website hosting](runbook/website-hosting.md): Cloudflare deploys and tokens.
- [Dependencies](runbook/dependencies.md): Renovate, Expo upgrades, overrides, native patches, widget runtime.
