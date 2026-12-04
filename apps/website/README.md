# UT Dining Website

The marketing site for UT Dining: a feature overview, the changelog and the privacy policy.

## Getting Started

The website is part of the UT Dining monorepo. From the repo root:

```bash
make setup
make website          # http://localhost:3001
pnpm --filter @ut-dining/website build
WEBSITE_STATIC_EXPORT=1 pnpm --filter @ut-dining/website build   # static copy in apps/website/out (PR previews)
```

## Changelog

`/changelog/` and the home page's "What's new" card render on the server from published rows in the Supabase `changelog` table (`WEBSITE_SUPABASE_URL`, `WEBSITE_SUPABASE_ANON_KEY`). Pages revalidate every 5 minutes, so dashboard edits show up without a deploy. Without the variables, or if the request fails, the site uses `content/changelog.json`.

## SEO

- `WEBSITE_SITE_URL` sets the absolute site URL used for canonical links, Open Graph, the sitemap and JSON-LD. Without it, Vercel builds fall back to the production or branch URL.
- Each page sets its own title, description and canonical URL through `pageMetadata()` in `lib/site.ts`.
- `public/og.png` is the share image for Open Graph and Twitter cards.
- The home page has JSON-LD for the Organization, WebSite and MobileApplication.
- `app/sitemap.ts`, `app/robots.ts` and `app/manifest.ts` generate the sitemap, robots.txt and the web manifest. Vercel preview deployments disallow crawling.
- The `apple-itunes-app` meta shows Safari's Smart App Banner on iPhone.

## Deployment

The site is a static export on Cloudflare Workers static assets, with a small Worker (`worker/index.ts`) that fills in share links. `.github/workflows/website-deploy.yml` deploys `staging` to the `ut-dining-website-staging` Worker (dev Supabase, not indexed) and `main` to the `ut-dining-website` Worker (prod Supabase), on every push and every 3 hours. Pull requests get a static preview from `website-preview.yml`, without the share pages.

To try the Worker locally:

```bash
cd apps/website
WEBSITE_STATIC_EXPORT=1 WEBSITE_SHARE_IMAGES=1 WEBSITE_SUPABASE_URL=<dev url> WEBSITE_SUPABASE_ANON_KEY=<dev anon key> pnpm build
npx wrangler@4.168.0 dev --config wrangler.site.jsonc --var WEBSITE_SUPABASE_URL:<dev url> --var WEBSITE_SUPABASE_ANON_KEY:<dev anon key>
```

`utdining.app` is a Custom Domain of the `ut-dining-website` Worker, declared in `wrangler.site.jsonc` (production has no workers.dev URL). `www` redirects to it. The Vercel project `ut-dining-website` still builds `main` as a rollback for about a week after the 2026-12-04 move, then goes away with `vercel.json`.

## License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) for more details.
