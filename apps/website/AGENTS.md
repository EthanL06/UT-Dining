# apps/website

Public site, changelog and privacy policy. Next.js 16. Production is a static export on Cloudflare Workers static assets plus a small Worker for share links (Vercel serves `utdining.app`, server-rendered with ISR, until the DNS cutover). Read the root `AGENTS.md` first and `README.md` here.

- Until the DNS cutover, Vercel serves the site at `utdining.app`. `WEBSITE_STATIC_EXPORT=1` builds a static copy in `apps/website/out`, which the Cloudflare PR previews (`website-preview.yml`) and `scripts/qa/size-report.sh` use. `WEBSITE_BASE_PATH` can serve it under a sub-path; links and assets go through `asset` in `lib/site.ts`. The App Store privacy link is `https://utdining.app/privacy-policy/`, so `/privacy-policy/` must not move. `make website` serves it at http://localhost:3001/.
- Cloudflare: `website-deploy.yml` builds the static export (`WEBSITE_STATIC_EXPORT=1 WEBSITE_SHARE_IMAGES=1`) and deploys it with `wrangler.site.jsonc` on every push to `staging` (Worker `ut-dining-website-staging`, dev Supabase, noindex) and `main` (Worker `ut-dining-website`, prod Supabase, `--env production`), and every 3 hours (both branches, so new dishes from each scrape get preview images), so changelog and blog data refresh without a push. The Workers Free plan allows 10 ms of CPU per request, which Next.js rendering on the server can't meet, so nothing renders React at request time.
- Share links: `/menu/`, `/dish/` and `/place/` are served by `worker/index.ts`. It fetches the share data from Supabase (cached 5 minutes in the Cache API), takes the prebuilt shell `/<kind>/_/` (`page.static.tsx`, which renders `ShareShell`), rewrites the title, description, canonical and Open Graph tags with `HTMLRewriter`, and embeds the data as JSON that `ShareShell` renders in the browser. Preview images (`/og/`) are prebuilt PNGs (`route.static.tsx`, listed by `lib/share-targets.ts`: every place, every menu from today on, and today's and tomorrow's dishes); the Worker falls back from a dish to its menu, its place, then the generic card. Server builds (`make website`, Vercel) still use the `.dynamic.tsx` routes. `worker/` has its own `tsconfig.json` with `@cloudflare/workers-types` (in knip's `ignoreDependencies` because only that tsconfig uses it).
- `wrangler.jsonc` is only the static PR preview Worker. Run wrangler from its own install (`npx wrangler@<version>`), because the workspace's pinned esbuild breaks `wrangler deploy` inside the repo.
- Never read files with `node:fs` in a page; a Worker has no file system. Import them instead: `.md` files import as strings (`turbopack.rules` in `next.config.ts`), as `app/privacy-policy/page.tsx` does.
- Production checks go through `siteEnvironment()` in `lib/environment.ts` (`WEBSITE_ENV`, falling back to `VERCEL_ENV`), never `VERCEL_ENV` directly. It hides draft blog posts and blocks crawlers on previews.
- Blog posts are typed data, one file each in `lib/blog/posts/`, listed in `lib/blog/posts.ts`. `draft: true` hides a post in production until its feature ships. Screenshots go in `public/screenshots/`. Keep each post's steps and labels matching the app.
- Microinteractions are shared, so new UI uses them instead of new ones: the `press` class on buttons, chips and pills, `useIndicator` (`components/ui/useIndicator.ts`) for a highlight that slides between options, the `animate-pop-in`, `animate-rise`, `animate-sheet-up`, `animate-fade-in`, `animate-bump`, `animate-heart-pop` and `animate-roll` utilities from `app/globals.css`, and the `reveal` class for tiles that fade up on scroll. Reduced motion is handled once in `globals.css`. Hover areas hug what they highlight, so a text link never stretches across its grid column.
- Images can't be dragged (`theme.js` and `globals.css` handle every `img`), and drawn mockups (phone frames, fake widgets, rows and charts) get `select-none` so a drag doesn't select their text.
- `next dev` keeps the block below up to date. Commit it when it changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
