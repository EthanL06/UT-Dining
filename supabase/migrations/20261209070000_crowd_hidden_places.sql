create table if not exists public.crowd_hidden_places (
  location_id uuid primary key references public.location (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.crowd_hidden_places enable row level security;
revoke all on public.crowd_hidden_places from anon, authenticated;

insert into public.crowd_hidden_places (location_id)
select id from public.location where name = 'Jester City Market'
on conflict (location_id) do nothing;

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
    where report.created_at > now() - interval '20 minutes'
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


create or replace function public.crowd_curve(p_location_id uuid)
returns table (weekday smallint, slot smallint, sessions real)
language sql
stable
security definer
set search_path = ''
as $$
  select usual.weekday, usual.slot, usual.sessions
  from public.crowd_usual as usual
  where usual.location_id = p_location_id
    and private.feature_enabled('crowd_levels')
    and not exists (
      select 1 from public.crowd_hidden_places as hidden
      where hidden.location_id = p_location_id
    )
  order by usual.weekday, usual.slot;
$$;
