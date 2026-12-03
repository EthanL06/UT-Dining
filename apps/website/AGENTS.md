# apps/website

Public site, changelog and privacy policy. Next.js 16, server-rendered with ISR, deployed as a Cloudflare Worker through OpenNext (Vercel serves `utdining.app` until the DNS cutover). Read the root `AGENTS.md` first and `README.md` here.

- Until the DNS cutover, Vercel serves the site at `utdining.app`. `WEBSITE_STATIC_EXPORT=1` builds a static copy in `apps/website/out`, which the Cloudflare PR previews (`website-preview.yml`) and `scripts/qa/size-report.sh` use. `WEBSITE_BASE_PATH` can serve it under a sub-path; links and assets go through `asset` in `lib/site.ts`. The App Store privacy link is `https://utdining.app/privacy-policy/`, so `/privacy-policy/` must not move. `make website` serves it at http://localhost:3001/.
- Cloudflare: `website-deploy.yml` builds with `opennextjs-cloudflare build --config wrangler.server.jsonc` and deploys on every push to `staging` (Worker `ut-dining-website-staging`, dev Supabase, noindex) and `main` (Worker `ut-dining-website`, prod Supabase, `--env production`). ISR pages live in an R2 bucket per Worker (`open-next.config.ts`). `wrangler.jsonc` is only the static PR preview Worker. Run wrangler from its own install (`npx wrangler@<version>`), because the workspace's pinned esbuild breaks `wrangler deploy` inside the repo.
- The Worker has no file system at runtime, so never read files with `node:fs` in a page. Import them instead: `.md` files import as strings (`turbopack.rules` in `next.config.ts`), as `app/privacy-policy/page.tsx` does.
- Production checks go through `siteEnvironment()` in `lib/environment.ts` (`WEBSITE_ENV`, falling back to `VERCEL_ENV`), never `VERCEL_ENV` directly. It hides draft blog posts and blocks crawlers on previews.
- Blog posts are typed data, one file each in `lib/blog/posts/`, listed in `lib/blog/posts.ts`. `draft: true` hides a post in production until its feature ships. Screenshots go in `public/screenshots/`. Keep each post's steps and labels matching the app.
- `next dev` keeps the block below up to date. Commit it when it changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
