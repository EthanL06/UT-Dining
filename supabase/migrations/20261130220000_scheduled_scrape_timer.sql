-- GitHub's own schedule drops or delays scraper runs by hours, so Postgres starts
-- them instead. Each call dispatches the scraper workflow with scheduled=true, and
-- the workflow skips itself when menus were already scraped in the last 6 hours.
--
-- Nothing is dispatched until these Vault secrets exist (set them per project, never
-- in a migration):
--   scraper_dispatch_token     fine-grained GitHub token, Actions read and write on the repo
--   scraper_dispatch_workflow  scraper.yml (prod) or scraper-dev.yml (dev)
--   scraper_dispatch_ref       main (prod) or staging (dev)

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.dispatch_scheduled_scrape()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
  workflow text;
  branch text;
begin
  select decrypted_secret into token
  from vault.decrypted_secrets
  where name = 'scraper_dispatch_token';

  select decrypted_secret into workflow
  from vault.decrypted_secrets
  where name = 'scraper_dispatch_workflow';

  select decrypted_secret into branch
  from vault.decrypted_secrets
  where name = 'scraper_dispatch_ref';

  if token is null or workflow is null or branch is null then
    return null;
  end if;

  return net.http_post(
    url := format(
      'https://api.github.com/repos/EthanL06/UT-Dining/actions/workflows/%s/dispatches',
      workflow
    ),
    body := jsonb_build_object(
      'ref', branch,
      'inputs', jsonb_build_object('scheduled', 'true')
    ),
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || token,
      'Content-Type', 'application/json',
      'User-Agent', 'ut-dining-scheduled-scrape',
      'X-GitHub-Api-Version', '2022-11-28'
    )
  );
end;
$$;

revoke all on function private.dispatch_scheduled_scrape() from public, anon, authenticated;

-- 07:10 and 15:25 UTC, ten minutes after the GitHub schedule (1 AM and 9 AM Central
-- in winter, an hour later in summer, matching scraper.yml).
select cron.schedule(
  'scheduled-scrape-night',
  '10 7 * * *',
  'select private.dispatch_scheduled_scrape()'
);

select cron.schedule(
  'scheduled-scrape-morning',
  '25 15 * * *',
  'select private.dispatch_scheduled_scrape()'
);
