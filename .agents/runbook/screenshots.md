# Screenshots

- iOS from a cloud session: `make pr-screenshots PR=<n> SCREENS="home map"` (one-off screens as `name=<deep link path>`) runs the Mobile screenshots workflow for those screens and embeds light and dark in the PR body in 30 to 60 minutes. With no screens it adds the `screenshots` label, which takes every screen in `apps/mobile/e2e/screenshots.txt` on each push. Don't start a Remote Control session only for screenshots.
- iOS on Ethan's Mac (a thread already there): the same command in the PR's worktree leases its own simulator clone and falls back to CI when the Mac is busy (`--ci` forces it). `make sim-release` as soon as you're done.
- Admin screens: copy the `admin` lines of `apps/mobile/e2e/screenshots.txt`; the fixture server signs in a fixture-only admin and is read-only, so the data must be in the fixtures.
- A run fails on a splash-only or flat image and leaves out a screen that never showed its wait text. Check a folder with `make check-screenshots DIR=<dir>`.
- Web: take them in the container with the preinstalled Chromium, then `make pr-setup PR=<n> IMAGES=<dir>`. Every image goes inline in the PR body, never a link to a folder.
- Before claiming a visual change, look at the current state first; it may already look that way.
- CI compares each PR screenshot with the same screen on `assets/staging` and lists what changed in the run summary (share of pixels and which rows). Check that every change is one the PR meant to make.
