-- One row per favorite-alerts run that tried to send (scheduled runs outside the 8 AM
-- Central hour and dry runs are not recorded). The dashboard status page reads the
-- newest row through favorite_alert_status() to show a failed or missing run.

create table if not exists public.favorite_alert_runs (
  id bigint generated always as identity primary key,
  ran_at timestamp with time zone not null default now(),
  alert_date date not null,
  devices integer not null default 0,
  accepted integer not null default 0,
  rejected integer not null default 0,
  failed_batches integer not null default 0,
  removed_tokens integer not null default 0,
  errors jsonb not null default '[]'::jsonb
);

create index if not exists favorite_alert_runs_ran_at_idx
  on public.favorite_alert_runs (ran_at desc);

alter table public.favorite_alert_runs enable row level security;
revoke all on table public.favorite_alert_runs from anon, authenticated;

create or replace function public.favorite_alert_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  latest jsonb;
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only dashboard admins can read the status'
      using errcode = 'insufficient_privilege';
  end if;

  select to_jsonb(runs) into latest
  from public.favorite_alert_runs as runs
  order by runs.ran_at desc
  limit 1;

  return jsonb_build_object('latest', latest);
end;
$$;

revoke all on function public.favorite_alert_status() from public, anon;
grant execute on function public.favorite_alert_status() to authenticated, service_role;
