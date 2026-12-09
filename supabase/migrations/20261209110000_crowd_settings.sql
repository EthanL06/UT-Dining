alter table public.app_information
  add column if not exists crowd_settings jsonb not null default '{}'::jsonb
    constraint app_information_crowd_settings_object check (jsonb_typeof(crowd_settings) = 'object');

create or replace function private.crowd_report_window()
returns interval
language sql
stable
security definer
set search_path = ''
as $$
  select make_interval(
    mins => coalesce(
      (
        select case
          when jsonb_typeof(info.crowd_settings -> 'report_window_minutes') = 'number'
            and (info.crowd_settings ->> 'report_window_minutes')::numeric between 5 and 120
          then floor((info.crowd_settings ->> 'report_window_minutes')::numeric)::integer
        end
        from public.app_information as info
        order by info.created_at
        limit 1
      ),
      20
    )
  );
$$;

revoke all on function private.crowd_report_window() from public, anon, authenticated;

create or replace function public.crowd_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select info.crowd_settings from public.app_information as info order by info.created_at limit 1),
    '{}'::jsonb
  );
$$;

revoke all on function public.crowd_settings() from public;
grant execute on function public.crowd_settings() to anon, authenticated, service_role;

create or replace function public.crowd_now()
returns table (location_id uuid, recent real, usual real, peak real, reports jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with clock as (
    select
      to_timestamp(floor(extract(epoch from now()) / 900) * 900) as current_bucket,
      extract(dow from timezone('America/Chicago', now()))::smallint as weekday
  ),
  recent_buckets as (
    select bucket
    from clock,
      lateral (
        values (clock.current_bucket - interval '30 minutes'),
          (clock.current_bucket - interval '15 minutes')
      ) as wanted (bucket)
  ),
  recent_slots as (
    select (
      extract(hour from timezone('America/Chicago', bucket)) * 4
      + floor(extract(minute from timezone('America/Chicago', bucket)) / 15)
    )::smallint as slot
    from recent_buckets
  ),
  recent as (
    select activity.location_id, sum(activity.sessions)::real as sessions
    from public.crowd_activity as activity
    where activity.bucket in (select bucket from recent_buckets)
    group by activity.location_id
  ),
  today_usual as (
    select usual.location_id, usual.slot, usual.sessions
    from public.crowd_usual as usual, clock
    where usual.weekday = clock.weekday
  ),
  usual_now as (
    select location_id, sum(sessions)::real as sessions
    from today_usual
    where slot in (select slot from recent_slots)
    group by location_id
  ),
  peaks as (
    select location_id, max(pair)::real as sessions
    from (
      select
        location_id,
        sessions + coalesce(lead(sessions) over (partition by location_id order by slot), 0) as pair
      from today_usual
    ) as paired
    group by location_id
  ),
  live_reports as (
    select
      report.location_id,
      jsonb_agg(
        jsonb_build_object(
          'level', report.level,
          'line', report.line_minutes,
          'age', floor(extract(epoch from now() - report.created_at))::integer
        )
        order by report.created_at desc
      ) as items
    from public.crowd_reports as report
    where report.created_at > now() - private.crowd_report_window()
    group by report.location_id
  ),
  places as (
    select location_id from peaks
    union
    select location_id from live_reports
  )
  select
    places.location_id,
    coalesce(recent.sessions, 0)::real,
    usual_now.sessions,
    coalesce(peaks.sessions, 0)::real,
    coalesce(live_reports.items, '[]'::jsonb)
  from places
  left join recent on recent.location_id = places.location_id
  left join usual_now on usual_now.location_id = places.location_id
  left join peaks on peaks.location_id = places.location_id
  left join live_reports on live_reports.location_id = places.location_id
  where private.feature_enabled('crowd_levels')
    and not exists (
      select 1 from public.crowd_hidden_places as hidden
      where hidden.location_id = places.location_id
    );
$$;
