# Edge functions on production

- Deploy from GitHub, no Mac needed: Actions > "Deploy edge functions" (`functions-deploy.yml`) > Run workflow on `main`, with the names separated by spaces (`admin-tools manual-push-notification`). It refuses any other branch, checks each name against `supabase/functions/`, deploys with the CLI's server-side bundling (`--use-api`, no Docker) to `yrmylgizphirqqkzgbth`, and lists the live functions at the end. It needs the `SUPABASE_PROD_ACCESS_TOKEN` repository secret, a personal access token of the prod Supabase account that Ethan adds.
- Each run changes production, so it needs Ethan's OK first. It deploys what `main` has, so a function change reaches prod only after the promotion that carries it.
- Dev functions still deploy by hand: `supabase functions deploy <name> --project-ref bdnlfwyfgvaployvrivk`.
