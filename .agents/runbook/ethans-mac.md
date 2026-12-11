# Ethan's Mac

- Builds don't run on the Mac (they run on GitHub's macOS runners). Use it only when a flow needs it, through a Remote Control session.
- Threads share it. Never boot or drive one of Ethan's own simulators: `make sim-lease OWNER=<thread>` prints `<UDID> <slot>`; use `SIM=<UDID>` and Metro port `8090+slot`. `make sim-release` the moment you're done; renew with `scripts/dev/sim-lease.sh renew <UDID>` between steps longer than 15 minutes. After a native change, `scripts/dev/sim-lease.sh golden --from <UDID or .app>` refreshes the golden simulator. `make sim-sweeper ARGS=status` checks the sweeper.
- Agents can't read `.env.local` there: make every worktree with `make worktree NAME=<name>`.
- `.agents/agent-permissions.json` is the agents' allow and deny list there. Change it in a PR and ask Ethan to run `make agent-permissions`; never edit your own permissions.
- Regression QA before handing over an app change: `make qa SIM=<UDID> ARGS="--build-app --affected"` while iterating, the full `ARGS=--build-app` once before handover. A bug you found by hand gets a flow in `apps/mobile/e2e/qa`. When the Mac is offline, the `qa` label runs the suite on a GitHub runner.
- Shut down only simulators you booted; `make clean` when done, `make stop` also stops local Supabase.
