# apps/website

Public site, blog, menus, changelog and privacy policy at `utdining.app`: a static export on Cloudflare Workers Free plus `worker/index.ts` for share links. `make website` serves it at http://localhost:3001/.

- Workers Free gives 10 ms of CPU per request, so nothing renders React at request time. Share pages are prebuilt shells (`page.static.tsx`) that the Worker fills in; Vercel server builds use the `.dynamic.tsx` twin. `make check-repo` fails when a twin or a redirect in `public/_redirects` and `next.config.ts` is missing.
- The app reads `/api/menus/v1/` (paths from `menuDayFilePath` and `menuCalendarFilePath` in `@ut-dining/core`). Shipped App Store apps read those files, so never move or rename them.
- `lib/og-card.tsx` and `apps/mobile/components/share/ShareCard.tsx` draw the same card, and `components/yearInFood/` matches `apps/mobile/components/yearInFood/`: change them together.
- Run wrangler from its own install (`npx wrangler@<version>`); the workspace's pinned esbuild breaks `wrangler deploy` inside the repo. `wrangler.jsonc` is only the PR preview Worker.
- Don't put the App Store rating in `aggregateRating`: Google forbids ratings collected on other sites.
- Blog posts are typed data in `lib/blog/posts/`; `draft: true` hides one until its feature ships. Keep each post's steps matching the app.
- New UI uses the shared microinteractions: the `press` class, `useIndicator`, the `animate-*` utilities and `reveal` in `app/globals.css` (reduced motion is handled there). Hover areas hug what they highlight; drawn mockups get `select-none`.
- `next dev` rewrites the blocks below. Commit them when they change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
