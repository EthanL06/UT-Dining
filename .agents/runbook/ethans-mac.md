# Ethan's Mac

- Parallel threads share the Mac. Never boot or drive one of Ethan's own simulators: `make sim-lease OWNER=<thread>` clones the "UT Dining golden" simulator and prints `<UDID> <slot>`; pass the UDID as `SIM=` and use Metro port `8090+slot`. `make sim-release` the moment the work is done. Between steps longer than 15 minutes, `scripts/dev/sim-lease.sh renew <UDID>`, or the sweeper takes it back. After a native change, `scripts/dev/sim-lease.sh golden --from <UDID or .app>` refreshes the golden simulator, which must hold a development client.
- Agents may not read or copy `.env.local` files there, so make every worktree with `make worktree NAME=<name>`, which copies them inside the script.
- `.agents/agent-permissions.json` is the allow and deny list for agent sessions there. Agents may not edit their own permissions: change the file in a PR and ask Ethan to run `make agent-permissions` (`ARGS=--check` says whether the Mac is current).
- Shut down only simulators you booted. `make clean` when done; `make stop` also stops local Supabase.
