-- In-app reports of wrong hours, menus or place info (issue #123). People send them from
-- the app without an account; only dashboard admins can read or change them. The app
-- writes through submit_data_report, which trims the note, drops repeats and limits each
-- device to 5 reports an hour and 20 a day.

create table if not exists public.data_reports (
  id bigint generated always as identity primary key,
  location_id uuid references public.location (id) on delete set null,
  location_name text not null,
  food_name text,
  kind text not null,
  detail text,
  note text,
  menu_date date,
  meal text,
  app_version text,
  device_id text not null,
  status text not null default 'open',
  created_at timestamp with time zone not null default now(),
  resolved_at timestamp with time zone,
  constraint data_reports_kind check (kind in ('hours', 'menu', 'open_closed', 'place', 'other')),
  constraint data_reports_status check (status in ('open', 'resolved', 'dismissed')),
  constraint data_reports_note_length check (note is null or char_length(note) <= 280)
);

create index if not exists data_reports_open_idx
  on public.data_reports (status, created_at desc);
create index if not exists data_reports_device_idx
  on public.data_reports (device_id, created_at desc);

alter table public.data_reports enable row level security;
revoke all on table public.data_reports from anon, authenticated;
grant select, update on table public.data_reports to authenticated;
grant all on table public.data_reports to service_role;

drop policy if exists "Dashboard admins read reports" on public.data_reports;
create policy "Dashboard admins read reports"
  on public.data_reports
  for select
  to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Dashboard admins update reports" on public.data_reports;
create policy "Dashboard admins update reports"
  on public.data_reports
  for update
  to authenticated
  using (public.is_dashboard_admin())
  with check (public.is_dashboard_admin());

-- Returns 'sent', 'duplicate' (an identical report from this device in the last day,
-- not stored again) or 'limited' (too many reports from this device).
create or replace function public.submit_data_report(
  p_device_id text,
  p_location_id uuid,
  p_kind text,
  p_detail text default null,
  p_note text default null,
  p_food_name text default null,
  p_menu_date date default null,
  p_meal text default null,
  p_app_version text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  place_name text;
  clean_note text := nullif(left(btrim(regexp_replace(coalesce(p_note, ''), '\s+', ' ', 'g')), 280), '');
  clean_detail text := nullif(left(btrim(coalesce(p_detail, '')), 60), '');
  clean_food text := nullif(left(btrim(coalesce(p_food_name, '')), 200), '');
  clean_meal text := nullif(left(btrim(coalesce(p_meal, '')), 60), '');
  clean_version text := nullif(left(btrim(coalesce(p_app_version, '')), 40), '');
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 128 then
    raise exception 'device id must be 8 to 128 characters';
  end if;
  if p_kind is null or p_kind not in ('hours', 'menu', 'open_closed', 'place', 'other') then
    raise exception 'unknown report kind';
  end if;

  select place.name into place_name from public.location as place where place.id = p_location_id;
  if place_name is null then
    raise exception 'unknown place';
  end if;

  perform pg_advisory_xact_lock(hashtext('data_reports:' || p_device_id));

  if exists (
    select 1
    from public.data_reports as report
    where report.device_id = p_device_id
      and report.created_at > now() - interval '1 day'
      and report.location_id = p_location_id
      and report.kind = p_kind
      and report.detail is not distinct from clean_detail
      and report.food_name is not distinct from clean_food
      and report.note is not distinct from clean_note
  ) then
    return 'duplicate';
  end if;

  if (
    select count(*) from public.data_reports as report
    where report.device_id = p_device_id and report.created_at > now() - interval '1 hour'
  ) >= 5
  or (
    select count(*) from public.data_reports as report
    where report.device_id = p_device_id and report.created_at > now() - interval '1 day'
  ) >= 20 then
    return 'limited';
  end if;

  insert into public.data_reports (
    location_id, location_name, food_name, kind, detail, note, menu_date, meal, app_version, device_id
  )
  values (
    p_location_id, place_name, clean_food, p_kind, clean_detail, clean_note, p_menu_date,
    clean_meal, clean_version, p_device_id
  );

  return 'sent';
end;
$$;

revoke all on function public.submit_data_report(text, uuid, text, text, text, text, date, text, text) from public;
grant execute on function public.submit_data_report(text, uuid, text, text, text, text, date, text, text)
  to anon, authenticated, service_role;
