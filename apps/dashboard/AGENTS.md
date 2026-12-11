# apps/dashboard

Admin dashboard (Next.js 16 App Router, Mantine, Supabase SSR auth) on Vercel. `make dashboard` serves it on :3000.

- Sign-in is Google only, for emails in `public.dashboard_admins`. To use it locally without Google, mint a session as in step 5 of `.agents/skills/verifier-browser/SKILL.md`.
- Vercel Production uses the prod Supabase project; Preview and Development use dev. Never point a preview at prod.
- CI builds with placeholder Supabase env vars, so reading env at import time breaks the build: read it inside the function that needs it.
- `next dev` rewrites the block below. Commit it when it changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
