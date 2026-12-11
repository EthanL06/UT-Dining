# Website hosting

- `utdining.app` is the Cloudflare Worker `ut-dining-website` on the Workers Free plan; the dashboard and `status.utdining.app` stay on Vercel.
- `website-deploy.yml` deploys `staging` (Worker `ut-dining-website-staging`, dev Supabase) and `main` (prod) on every push, both every 3 hours, and `main` after each prod scrape. Run it by hand to refresh the site at once.
- `CLOUDFLARE_API_TOKEN` needs Workers Scripts and Workers Routes on the zone, because `wrangler.site.jsonc` declares the custom domain.
- PR previews: `https://pr-<n>-ut-dining-website-preview.ethanlanting.workers.dev/`.
- After a deploy, check pages, share links, `/og/` images, `/.well-known/apple-app-site-association` (200, `application/json`, no redirect), `robots.txt` and the sitemap.
