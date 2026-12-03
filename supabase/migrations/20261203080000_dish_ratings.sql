-- Dish ratings (issue #116): a thumbs up or down per dish per dining hall. Each install
-- signs in with a Supabase anonymous user the first time it rates, so every vote belongs
-- to one auth user and a repeat vote replaces the old one. Nobody can read or write the
-- votes directly: the app writes through rate_dish and reads totals through dish_scores.
--
-- A dish is its name, trimmed, with runs of spaces collapsed and lower-cased, at one
-- dining hall, so a dish builds up ratings across days. The app normalizes names the same
-- way (normalizeDishName in @ut-dining/core).

-- Sign-ups stay limited to dashboard admins, except anonymous users, which the app creates
-- for ratings. Anonymous users have no email, so is_dashboard_admin() is always false for
-- them, and every table write except the RPCs below still needs a dashboard admin.
create or replace function public.enforce_dashboard_admin_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_anonymous then
    return new;
  end if;
  if not exists (
    select 1 from public.dashboard_admins as admin where admin.email = lower(new.email)
  ) then
    raise exception 'Sign-ups are limited to dashboard admins'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_dashboard_admin_signup() from public, anon, authenticated;

create or replace function public.normalize_dish_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g')), '');
$$;

grant execute on function public.normalize_dish_name(text) to anon, authenticated, service_role;

create table if not exists public.dish_ratings (
  location_id uuid not null references public.location (id) on delete cascade,
  dish text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  value smallint not null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  primary key (location_id, dish, user_id),
  constraint dish_ratings_value check (value in (-1, 1)),
  constraint dish_ratings_dish_length check (char_length(dish) between 1 and 200)
);

create index if not exists dish_ratings_user_idx on public.dish_ratings (user_id);

alter table public.dish_ratings enable row level security;
revoke all on table public.dish_ratings from anon, authenticated;
grant all on table public.dish_ratings to service_role;

-- Every call to rate_dish, kept for two days, so the hourly and daily limits also count
-- votes that were changed or cleared.
create table if not exists public.dish_rating_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamp with time zone not null default now()
);

create index if not exists dish_rating_events_user_idx
  on public.dish_rating_events (user_id, created_at desc);

alter table public.dish_rating_events enable row level security;
revoke all on table public.dish_rating_events from anon, authenticated;
grant all on table public.dish_rating_events to service_role;

-- Users whose votes are left out of every score, because they voted in a burst.
create table if not exists public.dish_rating_flags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text not null,
  created_at timestamp with time zone not null default now()
);

alter table public.dish_rating_flags enable row level security;
revoke all on table public.dish_rating_flags from anon, authenticated;
grant all on table public.dish_rating_flags to service_role;

-- p_value is 1 (liked), -1 (not for me) or 0 (clear the vote). Returns 'saved',
-- 'cleared', 'limited' (over 60 votes an hour or 200 a day) or 'not_served' (the dish
-- was not on that hall's menu today or on an earlier day).
create or replace function public.rate_dish(p_location_id uuid, p_dish text, p_value integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean_dish text := public.normalize_dish_name(left(p_dish, 400));
  today date := (timezone('America/Chicago', now()))::date;
  hour_count integer;
  day_count integer;
  burst_count integer;
begin
  if uid is null then
    raise exception 'sign in required';
  end if;
  if p_value is null or p_value not in (-1, 0, 1) then
    raise exception 'value must be -1, 0 or 1';
  end if;
  if clean_dish is null or char_length(clean_dish) > 200 then
    raise exception 'dish name must be 1 to 200 characters';
  end if;

  if not exists (
    select 1
    from public.menu as menu
    join public.menu_category as category on category.menu_id = menu.id
    join public.food_item as food on food.menu_category_id = category.id
    where menu.location_id = p_location_id
      and menu.date <= today
      and public.normalize_dish_name(food.name) = clean_dish
  ) then
    return 'not_served';
  end if;

  perform pg_advisory_xact_lock(hashtext('dish_ratings:' || uid::text));

  delete from public.dish_rating_events
  where user_id = uid and created_at < now() - interval '2 days';

  select
    count(*) filter (where created_at > now() - interval '1 hour'),
    count(*) filter (where created_at > now() - interval '1 day'),
    count(*) filter (where created_at > now() - interval '10 minutes')
  into hour_count, day_count, burst_count
  from public.dish_rating_events
  where user_id = uid;

  if hour_count >= 60 or day_count >= 200 then
    return 'limited';
  end if;

  if burst_count >= 40 then
    insert into public.dish_rating_flags (user_id, reason)
    values (uid, 'burst')
    on conflict (user_id) do nothing;
  end if;

  insert into public.dish_rating_events (user_id) values (uid);

  if p_value = 0 then
    delete from public.dish_ratings
    where location_id = p_location_id and dish = clean_dish and user_id = uid;
    return 'cleared';
  end if;

  insert into public.dish_ratings (location_id, dish, user_id, value)
  values (p_location_id, clean_dish, uid, p_value)
  on conflict (location_id, dish, user_id) do update
    set value = excluded.value, updated_at = now();

  return 'saved';
end;
$$;

revoke all on function public.rate_dish(uuid, text, integer) from public, anon;
grant execute on function public.rate_dish(uuid, text, integer) to authenticated, service_role;

-- Counted votes: not from flagged users, and not from accounts under a day old.
create or replace function private.counted_dish_ratings()
returns table (location_id uuid, dish text, value smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select rating.location_id, rating.dish, rating.value
  from public.dish_ratings as rating
  join auth.users as account on account.id = rating.user_id
  where account.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
    );
$$;

revoke all on function private.counted_dish_ratings() from public, anon, authenticated;

-- Totals for every dish with at least 10 counted votes. The app stores these with its
-- menus and decides what to show.
create or replace function public.dish_scores()
returns table (location_id uuid, dish text, liked integer, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    counted.location_id,
    counted.dish,
    (count(*) filter (where counted.value = 1))::integer as liked,
    count(*)::integer as total
  from private.counted_dish_ratings() as counted
  group by counted.location_id, counted.dish
  having count(*) >= 10;
$$;

revoke all on function public.dish_scores() from public;
grant execute on function public.dish_scores() to anon, authenticated, service_role;

-- Dashboard: every rated dish with all its counted votes, the votes of the last day, and
-- the votes left out, so admins can spot sudden swings.
create or replace function public.admin_dish_scores()
returns table (
  location_id uuid,
  location_name text,
  dish text,
  liked integer,
  total integer,
  liked_last_day integer,
  total_last_day integer,
  left_out integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_dashboard_admin() then
    raise exception 'dashboard admins only';
  end if;

  return query
  with marked as (
    select
      rating.location_id,
      rating.dish,
      rating.value,
      rating.updated_at,
      (
        account.created_at < now() - interval '1 day'
        and not exists (
          select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
        )
      ) as counted
    from public.dish_ratings as rating
    join auth.users as account on account.id = rating.user_id
  )
  select
    marked.location_id,
    place.name,
    marked.dish,
    (count(*) filter (where marked.counted and marked.value = 1))::integer,
    (count(*) filter (where marked.counted))::integer,
    (count(*) filter (
      where marked.counted and marked.value = 1 and marked.updated_at > now() - interval '1 day'
    ))::integer,
    (count(*) filter (
      where marked.counted and marked.updated_at > now() - interval '1 day'
    ))::integer,
    (count(*) filter (where not marked.counted))::integer
  from marked
  join public.location as place on place.id = marked.location_id
  group by marked.location_id, place.name, marked.dish;
end;
$$;

revoke all on function public.admin_dish_scores() from public, anon;
grant execute on function public.admin_dish_scores() to authenticated, service_role;
