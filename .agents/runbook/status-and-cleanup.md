# Status and cleanup

- `make status` (about 40 s) lists open PRs with CI and merge state, what waits on Ethan, what needs an agent, OTA previews per PR, dev builds, the staging OTA and recent merges. `ARGS=--json` for machine output.
- Without GitHub API access, read `https://raw.githubusercontent.com/EthanL06/UT-Dining/assets/status/live.md` and check its `Generated` time; older than 15 minutes is stale, so refresh it (`gh workflow run status-snapshot.yml --ref staging`) or say it is unverified.
- Never report a build, preview, check or OTA state from memory, a note or an old PR comment (the Mobile preview comment says "already running" forever).
- `make cleanup` lists merged branches, worktrees with nothing unpushed and stale simulator clones; `make cleanup YES=1` deletes them.
