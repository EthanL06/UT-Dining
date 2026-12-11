# Pull requests and merging

1. Branch from `origin/staging`: `make worktree NAME=<type>-<slug>` or `git switch -c <type>-<slug> origin/staging`. One independent PR per change; stack only when Ethan asks (a cloud session can't merge or retarget a stacked PR), and then run `gh stack` on his Mac with `--base staging`.
2. `make verify`, then push and let the pre-push hook run.
3. Write the body to a file, then run on its own: `make pr-open TITLE="<conventional title>" BODY=<file> THREAD=<project thread URL> LABELS="<labels>"`. It checks the title, AI credit, "Closes #<n>" or "No issue: <why>", `## Screenshots` for UI changes and that the branch is pushed, opens the PR with one REST call and runs `make pr-setup` (attribution lines, assigns Ethan, requests review, labels). `make pr-setup PR=<n> IMAGES=<dir>` adds images later.
4. `make pr-ready PR=<n>` waits for mergeability, merges `staging` in when behind, waits for the required checks, ignores Vercel, and ends GREEN or RED with failed job tails (exit 0 green, 1 red, 3 running). On a conflict, merge `origin/staging` by hand and push; never force-push.
   - GitHub Actions down (githubstatus.com) and no runs on the PR: on Ethan's Mac, `make worktree NAME=<name> REF=origin/<branch>`, then `make db-check` and `make check`, and report the results on the PR.
5. Ask Ethan before merging each PR. After his yes, merge it yourself: `make merge-pr PR=<n> TITLE='<title>' BODY_FILE=<file>` (squash, hand-written message, no trailers). Without the Makefile: `gh api -X PUT repos/EthanL06/UT-Dining/pulls/<n>/merge -f merge_method=squash -f sha=<head sha> -f commit_title='<title> (#<n>)' -f commit_message='<body>'`; if refused, `PUT pulls/<n>/merge-async` with the full `expected_head_sha`. A draft first needs `POST repos/EthanL06/UT-Dining/pulls/<n>/ccr/ready_for_review`. When the Vercel deploy cap is hit, ignore Vercel checks.
6. After the merge, `make update-prs` merges `staging` into other open PRs that touch the same files (the "Update open PRs" workflow does it with `PR_UPDATE_TOKEN`). For an app change, `make ota-check PR=<n>` follows the staging update until it is live.
7. `Fixes #N` doesn't close issues on `staging`: close them by hand with `state_reason=completed`.

## Promotions (staging to main)

- Only Ethan promotes, with a merge commit (the one exception to squash). Each promotion's ordered steps live in a GitHub checklist issue, never a file in the repo; copy the last one. Every prod step needs his OK.
- Before opening it, the newest "Mobile E2E" push run on `staging` must be green: the promotion's required "Maestro on iOS" check reuses it when the app files match, otherwise it runs the suite itself (20 to 25 minutes). New paths that change what the flows see go in the workflow's `APP_PATHS` and `push.paths`.
- The Copy review workflow runs only when a PR adds or changes app or website copy. It sends those strings with the App copy rules in `AGENTS.md` to Claude Code on Ethan's subscription and leaves warnings on the PR; it never blocks a merge. It needs the repo secret `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`); without it the run says so and passes.
