# Promotions (staging to main)

- Each promotion has its own ordered checklist in `.agents/` (now `cutover-2.2.0.md`). Copy the last one for the next promotion and update the steps. Every prod step needs Ethan's OK.
- `make cutover` lists the steps and runs the read-only checks (site pages, the App Store version, `/api/status`, the dashboard). `make cutover ARGS="--run <step>"` dry-runs one prod step; without the dry run only with Ethan's OK for that step.
- Before promoting, the newest Mobile E2E push run on `staging` must be green.
