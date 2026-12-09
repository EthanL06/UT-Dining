-- Crowd levels (issue #115). Two sources feed "How Busy" on a place's menu:
--
-- 1. crowd_activity: how many app sessions opened each place's menu in each 15-minute
--    bucket, read from PostHog by the crowd-sync edge function every 15 minutes. No
--    device or person is stored, only a count per place and bucket. crowd_usual holds
--    the average per weekday and 15-minute slot (Central time) over the last 28 days,
--    counting only hours PostHog actually recorded: an hour of a day whose sessions
--    across every place are under a quarter of that hour's median is a gap (PostHog
--    dropped events when its free quota ran out) and is left out of the average.
-- 2. crowd_reports: one-tap "How busy is it?" reports from signed-in (anonymous)
--    accounts, the same accounts that rate dishes. One report per account and place
--    every 15 minutes (a newer one replaces it), at most 6 an hour and 20 a day.
--    Reports are deleted after 2 days.
--
-- pg_cron job `crowd-sync` calls the function through pg_net, using the Vault secrets
-- crowd_sync_url and crowd_sync_key when set, otherwise the function next to
-- favorite_alerts_url with favorite_alerts_key, like push-worker.

create table if not exists public.crowd_activity (
  location_id uuid not null references public.location (id) on delete cascade,
  bucket timestamp with time zone not null,
  sessions integer not null check (sessions >= 0),
  primary key (location_id, bucket)
);

create index if not exists crowd_activity_bucket_idx on public.crowd_activity (bucket);

create table if not exists public.crowd_usual (
  location_id uuid not null references public.location (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  slot smallint not null check (slot between 0 and 95),
  sessions real not null,
  primary key (location_id, weekday, slot)
);

create table if not exists public.crowd_reports (
  id bigint generated always as identity primary key,
  location_id uuid not null references public.location (id) on delete cascade,
  user_id uuid not null,
  level smallint not null check (level between 1 and 3),
  line_minutes smallint check (line_minutes in (0, 5, 10, 15)),
  created_at timestamp with time zone not null default now()
);

create index if not exists crowd_reports_location_idx
  on public.crowd_reports (location_id, created_at desc);
create index if not exists crowd_reports_user_idx
  on public.crowd_reports (user_id, created_at desc);

alter table public.crowd_activity enable row level security;
alter table public.crowd_usual enable row level security;
alter table public.crowd_reports enable row level security;

revoke all on table public.crowd_activity from anon, authenticated;
revoke all on table public.crowd_usual from anon, authenticated;
revoke all on table public.crowd_reports from anon, authenticated;

create or replace function private.refresh_crowd_usual()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (timezone('America/Chicago', now()))::date;
begin
  delete from public.crowd_usual where true;

  insert into public.crowd_usual (location_id, weekday, slot, sessions)
  with local_rows as (
    select
      activity.location_id,
      activity.sessions,
      (timezone('America/Chicago', activity.bucket))::date as day,
      extract(hour from timezone('America/Chicago', activity.bucket))::smallint as hour,
      (
        extract(hour from timezone('America/Chicago', activity.bucket)) * 4
        + floor(extract(minute from timezone('America/Chicago', activity.bucket)) / 15)
      )::smallint as slot
    from public.crowd_activity as activity
    where activity.bucket >= (today - 28)::timestamp at time zone 'America/Chicago'
      and activity.bucket < today::timestamp at time zone 'America/Chicago'
  ),
  days as (
    select generate_series(today - 28, today - 1, interval '1 day')::date as day
  ),
  hour_totals as (
    select days.day, hours.hour, coalesce(sum(local_rows.sessions), 0) as total
    from days
    cross join generate_series(0, 23) as hours (hour)
    left join local_rows on local_rows.day = days.day and local_rows.hour = hours.hour
    group by days.day, hours.hour
  ),
  typical as (
    select hour, percentile_cont(0.5) within group (order by total) as total
    from hour_totals
    group by hour
  ),
  data_hours as (
    select
      hour_totals.day,
      hour_totals.hour,
      extract(dow from hour_totals.day)::smallint as weekday
    from hour_totals
    join typical on typical.hour = hour_totals.hour
    where hour_totals.total >= greatest(0.25 * typical.total, 1)
  ),
  hour_days as (
    select weekday, hour, count(*) as days
    from data_hours
    group by weekday, hour
  )
  select
    local_rows.location_id,
    data_hours.weekday,
    local_rows.slot,
    (sum(local_rows.sessions)::real / hour_days.days)::real
  from local_rows
  join data_hours on data_hours.day = local_rows.day and data_hours.hour = local_rows.hour
  join hour_days on hour_days.weekday = data_hours.weekday and hour_days.hour = data_hours.hour
  group by local_rows.location_id, data_hours.weekday, local_rows.slot, hour_days.days;
end;
$$;

create or replace function public.record_crowd_activity(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved integer;
begin
  insert into public.crowd_activity (location_id, bucket, sessions)
  select
    (item ->> 'location_id')::uuid,
    (item ->> 'bucket')::timestamp with time zone,
    greatest((item ->> 'sessions')::integer, 0)
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) as item
  where exists (select 1 from public.location where id = (item ->> 'location_id')::uuid)
  on conflict (location_id, bucket) do update set sessions = excluded.sessions;
  get diagnostics saved = row_count;

  delete from public.crowd_activity where bucket < now() - interval '35 days';
  perform private.refresh_crowd_usual();
  return saved;
end;
$$;

create or replace function public.crowd_sync_since()
returns timestamp with time zone
language sql
stable
security definer
set search_path = ''
as $$
  select max(bucket) from public.crowd_activity;
$$;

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
  where private.feature_enabled('crowd_levels');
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
  order by usual.weekday, usual.slot;
$$;

create or replace function public.report_crowd(
  p_location_id uuid,
  p_level integer,
  p_line_minutes integer default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  recent_id bigint;
  hour_count integer;
  day_count integer;
begin
  if not private.feature_enabled('crowd_levels') then
    return 'limited';
  end if;
  if uid is null then
    raise exception 'sign in required';
  end if;
  if p_level is null or p_level not between 1 and 3 then
    raise exception 'level must be 1, 2 or 3';
  end if;
  if p_line_minutes is not null and p_line_minutes not in (0, 5, 10, 15) then
    raise exception 'line must be 0, 5, 10 or 15 minutes';
  end if;
  if not exists (select 1 from public.location where id = p_location_id) then
    raise exception 'unknown place';
  end if;

  perform pg_advisory_xact_lock(hashtext('crowd_reports:' || uid::text));

  delete from public.crowd_reports where created_at < now() - interval '2 days';

  select id into recent_id
  from public.crowd_reports
  where user_id = uid
    and location_id = p_location_id
    and created_at > now() - interval '15 minutes'
  order by created_at desc
  limit 1;

  if recent_id is not null then
    update public.crowd_reports
    set level = p_level, line_minutes = p_line_minutes, created_at = now()
    where id = recent_id;
    return 'sent';
  end if;

  select
    count(*) filter (where created_at > now() - interval '1 hour'),
    count(*) filter (where created_at > now() - interval '1 day')
  into hour_count, day_count
  from public.crowd_reports
  where user_id = uid;

  if hour_count >= 6 or day_count >= 20 then
    return 'limited';
  end if;

  insert into public.crowd_reports (location_id, user_id, level, line_minutes)
  values (p_location_id, uid, p_level, p_line_minutes);

  return 'sent';
end;
$$;

create or replace function private.dispatch_crowd_sync()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  endpoint text;
  secret text;
begin
  select decrypted_secret into endpoint
  from vault.decrypted_secrets
  where name = 'crowd_sync_url';

  select decrypted_secret into secret
  from vault.decrypted_secrets
  where name = 'crowd_sync_key';

  if endpoint is null then
    select regexp_replace(decrypted_secret, 'favorite-alerts/?$', 'crowd-sync') into endpoint
    from vault.decrypted_secrets
    where name = 'favorite_alerts_url';
  end if;

  if secret is null then
    select decrypted_secret into secret
    from vault.decrypted_secrets
    where name = 'favorite_alerts_key';
  end if;

  if endpoint is null or secret is null or endpoint not like '%/crowd-sync' then
    return null;
  end if;

  return net.http_post(
    url := endpoint,
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || secret,
      'Content-Type', 'application/json'
    ),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function private.refresh_crowd_usual() from public, anon, authenticated;
revoke all on function private.dispatch_crowd_sync() from public, anon, authenticated;
revoke all on function public.record_crowd_activity(jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sync_since() from public, anon, authenticated;
revoke all on function public.crowd_now() from public;
revoke all on function public.crowd_curve(uuid) from public;
revoke all on function public.report_crowd(uuid, integer, integer) from public, anon;

grant execute on function public.record_crowd_activity(jsonb) to service_role;
grant execute on function public.crowd_sync_since() to service_role;
grant execute on function public.crowd_now() to anon, authenticated, service_role;
grant execute on function public.crowd_curve(uuid) to anon, authenticated, service_role;
grant execute on function public.report_crowd(uuid, integer, integer)
  to authenticated, service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'crowd-sync';

select cron.schedule(
  'crowd-sync',
  '2,17,32,47 * * * *',
  'select private.dispatch_crowd_sync()'
);
