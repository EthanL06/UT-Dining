-- Stable dish IDs for ratings. A dish is the normalized name students see (dishes.key), so
-- the station copies UT makes of one recipe stay one dish. UT's recipe numbers
-- (RecNumAndPort in food_item.link) are kept per dish and hall in dish_recipes, and a new
-- name that reuses a recipe number of a dish with votes shows up as a possible rename for an
-- admin to confirm. Linking points a dish at another (linked_to); its votes then count toward
-- that dish at each hall. Votes keep their hall and the name they were cast under, so
-- unlinking restores everything. dish_scores and rate_dish keep their signatures, so the
-- shipped app works unchanged, and scores stay per hall.

create table if not exists public.dishes (
  id bigint generated always as identity primary key,
  key text not null unique,
  name text not null,
  linked_to bigint references public.dishes (id) on delete set null,
  linked_at timestamp with time zone,
  linked_by text,
  created_at timestamp with time zone not null default now(),
  constraint dishes_key_length check (char_length(key) between 1 and 200),
  constraint dishes_not_self_linked check (linked_to is null or linked_to <> id)
);

create index if not exists dishes_linked_to_idx on public.dishes (linked_to)
  where linked_to is not null;

alter table public.dishes enable row level security;
revoke all on table public.dishes from anon, authenticated;
grant all on table public.dishes to service_role;

create table if not exists public.dish_recipes (
  recipe text not null,
  dish_id bigint not null references public.dishes (id) on delete cascade,
  location_id uuid not null references public.location (id) on delete cascade,
  first_served date not null,
  last_served date not null,
  primary key (recipe, dish_id, location_id)
);

create index if not exists dish_recipes_dish_idx on public.dish_recipes (dish_id);

alter table public.dish_recipes enable row level security;
revoke all on table public.dish_recipes from anon, authenticated;
grant all on table public.dish_recipes to service_role;

create table if not exists public.dish_rename_dismissals (
  dish_id bigint not null references public.dishes (id) on delete cascade,
  other_dish_id bigint not null references public.dishes (id) on delete cascade,
  dismissed_by text,
  dismissed_at timestamp with time zone not null default now(),
  primary key (dish_id, other_dish_id)
);

alter table public.dish_rename_dismissals enable row level security;
revoke all on table public.dish_rename_dismissals from anon, authenticated;
grant all on table public.dish_rename_dismissals to service_role;

-- Adds a dish for every name served on or after p_from (every menu when null) and records
-- the recipe numbers it was served under. Returns how many dishes it added.
create or replace function private.sync_dishes_from(p_from date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  added integer;
begin
  create temporary table served on commit drop as
  select
    public.normalize_dish_name(left(food.name, 400)) as key,
    max(btrim(food.name)) as name,
    nullif(split_part(substring(food.link from 'RecNumAndPort=([^&]+)'), '*', 1), '') as recipe,
    menu.location_id,
    min(menu.date) as first_served,
    max(menu.date) as last_served
  from public.menu as menu
  join public.menu_category as category on category.menu_id = menu.id
  join public.food_item as food on food.menu_category_id = category.id
  where (p_from is null or menu.date >= p_from)
    and menu.location_id is not null
    and public.normalize_dish_name(left(food.name, 400)) is not null
    and char_length(public.normalize_dish_name(left(food.name, 400))) <= 200
  group by 1, 3, 4;

  with fresh as (
    select distinct on (served.key) served.key, served.name
    from served
    order by served.key, served.last_served desc
  ),
  inserted as (
    insert into public.dishes (key, name)
    select fresh.key, fresh.name from fresh
    on conflict (key) do nothing
    returning 1
  )
  select count(*) into added from inserted;

  insert into public.dish_recipes (recipe, dish_id, location_id, first_served, last_served)
  select served.recipe, dish.id, served.location_id, served.first_served, served.last_served
  from served
  join public.dishes as dish on dish.key = served.key
  where served.recipe is not null
  on conflict (recipe, dish_id, location_id) do update
    set first_served = least(public.dish_recipes.first_served, excluded.first_served),
        last_served = greatest(public.dish_recipes.last_served, excluded.last_served);

  drop table served;
  return added;
end;
$$;

revoke all on function private.sync_dishes_from(date) from public, anon, authenticated;

-- The scraper calls this after each upload. It looks back two days so a re-scraped day
-- still counts.
create or replace function public.sync_dishes()
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.sync_dishes_from((timezone('America/Chicago', now()))::date - 2);
$$;

revoke all on function public.sync_dishes() from public, anon, authenticated;
grant execute on function public.sync_dishes() to service_role;

select private.sync_dishes_from(null);

insert into public.dishes (key, name)
select distinct rating.dish, rating.dish
from public.dish_ratings as rating
on conflict (key) do nothing;

-- Counted votes, one per person per dish per hall (their latest, whichever name of the dish
-- it was cast under). dish_id is null only for a vote whose name has no dish row.
create or replace function private.counted_dish_votes()
returns table (location_id uuid, dish_id bigint, dish text, value smallint, updated_at timestamp with time zone)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (rating.location_id, coalesce(info.linked_to, info.id), rating.user_id,
    case when info.id is null then rating.dish end)
    rating.location_id,
    coalesce(info.linked_to, info.id),
    rating.dish,
    rating.value,
    rating.updated_at
  from public.dish_ratings as rating
  left join public.dishes as info on info.key = rating.dish
  where not exists (
    select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
  )
  order by rating.location_id, coalesce(info.linked_to, info.id), rating.user_id,
    case when info.id is null then rating.dish end, rating.updated_at desc;
$$;

revoke all on function private.counted_dish_votes() from public, anon, authenticated;

-- Same columns as before: one row per hall and name, so a linked name shows its dish's score.
create or replace function public.dish_scores()
returns table (location_id uuid, dish text, liked integer, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  with totals as (
    select
      vote.location_id,
      vote.dish_id,
      case when vote.dish_id is null then vote.dish end as loose_dish,
      (count(*) filter (where vote.value = 1))::integer as liked,
      count(*)::integer as total
    from private.counted_dish_votes() as vote
    group by vote.location_id, vote.dish_id, case when vote.dish_id is null then vote.dish end
    having count(*) >= coalesce(
      (
        select info.min_dish_ratings
        from public.app_information as info
        order by info.created_at
        limit 1
      ),
      1
    )
  )
  select totals.location_id, coalesce(named.key, totals.loose_dish), totals.liked, totals.total
  from totals
  left join public.dishes as named
    on totals.dish_id is not null and coalesce(named.linked_to, named.id) = totals.dish_id
  where private.feature_enabled('ratings');
$$;

revoke all on function public.dish_scores() from public;
grant execute on function public.dish_scores() to anon, authenticated, service_role;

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
  with votes as (
    select distinct on (rating.location_id, coalesce(info.linked_to, info.id), rating.user_id,
      case when info.id is null then rating.dish end)
      rating.location_id,
      coalesce(info.linked_to, info.id) as dish_id,
      rating.dish,
      rating.value,
      rating.updated_at,
      not exists (
        select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
      ) as counted
    from public.dish_ratings as rating
    left join public.dishes as info on info.key = rating.dish
    order by rating.location_id, coalesce(info.linked_to, info.id), rating.user_id,
      case when info.id is null then rating.dish end, rating.updated_at desc
  )
  select
    votes.location_id,
    place.name,
    coalesce(root.key, min(votes.dish)),
    (count(*) filter (where votes.counted and votes.value = 1))::integer,
    (count(*) filter (where votes.counted))::integer,
    (count(*) filter (
      where votes.counted and votes.value = 1 and votes.updated_at > now() - interval '1 day'
    ))::integer,
    (count(*) filter (
      where votes.counted and votes.updated_at > now() - interval '1 day'
    ))::integer,
    (count(*) filter (where not votes.counted))::integer
  from votes
  join public.location as place on place.id = votes.location_id
  left join public.dishes as root on root.id = votes.dish_id
  group by votes.location_id, place.name, votes.dish_id, root.key,
    case when votes.dish_id is null then votes.dish end;
end;
$$;

revoke all on function public.admin_dish_scores() from public, anon;
grant execute on function public.admin_dish_scores() to authenticated, service_role;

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
  target bigint;
begin
  if not private.feature_enabled('ratings') then
    return 'limited';
  end if;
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

  insert into public.dishes (key, name)
  values (clean_dish, btrim(left(p_dish, 400)))
  on conflict (key) do nothing;

  select coalesce(info.linked_to, info.id) into target
  from public.dishes as info
  where info.key = clean_dish;

  delete from public.dish_ratings as rating
  using public.dishes as info
  where rating.user_id = uid
    and rating.location_id = p_location_id
    and rating.dish <> clean_dish
    and info.key = rating.dish
    and coalesce(info.linked_to, info.id) = target;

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

-- Dashboard admins, or the service key the admin CLI uses.
create or replace function private.is_dish_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_dashboard_admin() or coalesce(auth.jwt() ->> 'role', '') = 'service_role';
$$;

revoke all on function private.is_dish_admin() from public, anon, authenticated;

-- Possible renames: a dish that is not linked, served more recently than another dish that
-- has votes and shares a UT recipe number with it, unless an admin said they differ.
create or replace function public.admin_dish_rename_candidates()
returns table (
  dish_id bigint,
  dish_name text,
  halls text[],
  first_served date,
  other_dish_id bigint,
  other_name text,
  other_halls text[],
  other_last_served date,
  liked integer,
  total integer,
  recipe text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_dish_admin() then
    raise exception 'dashboard admins only';
  end if;

  return query
  with spans as (
    select
      coalesce(info.linked_to, info.id) as root_id,
      min(served.first_served) as first_served,
      max(served.last_served) as last_served,
      array_agg(distinct place.name order by place.name) as halls
    from public.dish_recipes as served
    join public.dishes as info on info.id = served.dish_id
    join public.location as place on place.id = served.location_id
    group by coalesce(info.linked_to, info.id)
  ),
  scores as (
    select
      vote.dish_id as root_id,
      (count(*) filter (where vote.value = 1))::integer as liked,
      count(*)::integer as total
    from private.counted_dish_votes() as vote
    where vote.dish_id is not null
    group by vote.dish_id
  ),
  pairs as (
    select distinct on (fresh.id, coalesce(older.linked_to, older.id))
      fresh.id as fresh_id,
      coalesce(older.linked_to, older.id) as older_id,
      mine.recipe
    from public.dish_recipes as mine
    join public.dishes as fresh on fresh.id = mine.dish_id and fresh.linked_to is null
    join public.dish_recipes as theirs
      on theirs.recipe = mine.recipe and theirs.dish_id <> mine.dish_id
    join public.dishes as older on older.id = theirs.dish_id
    where coalesce(older.linked_to, older.id) <> fresh.id
      and not exists (
        select 1 from public.dishes as child where child.linked_to = fresh.id
      )
    order by fresh.id, coalesce(older.linked_to, older.id), mine.recipe
  )
  select
    fresh.id,
    fresh.name,
    fresh_span.halls,
    fresh_span.first_served,
    older.id,
    older.name,
    older_span.halls,
    older_span.last_served,
    scores.liked,
    scores.total,
    pairs.recipe
  from pairs
  join public.dishes as fresh on fresh.id = pairs.fresh_id
  join public.dishes as older on older.id = pairs.older_id
  join spans as fresh_span on fresh_span.root_id = pairs.fresh_id
  join spans as older_span on older_span.root_id = pairs.older_id
  join scores on scores.root_id = pairs.older_id
  where (fresh_span.last_served, fresh_span.first_served)
      > (older_span.last_served, older_span.first_served)
    and not exists (
      select 1
      from public.dish_rename_dismissals as dismissal
      where dismissal.dish_id = pairs.fresh_id and dismissal.other_dish_id = pairs.older_id
    )
  order by fresh_span.first_served desc, fresh.name;
end;
$$;

revoke all on function public.admin_dish_rename_candidates() from public, anon;
grant execute on function public.admin_dish_rename_candidates() to authenticated, service_role;

create or replace function public.admin_linked_dishes()
returns table (
  dish_id bigint,
  dish_name text,
  linked_to bigint,
  linked_to_name text,
  linked_at timestamp with time zone,
  linked_by text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_dish_admin() then
    raise exception 'dashboard admins only';
  end if;

  return query
  select info.id, info.name, target.id, target.name, info.linked_at, info.linked_by
  from public.dishes as info
  join public.dishes as target on target.id = info.linked_to
  order by info.linked_at desc nulls last, info.name;
end;
$$;

revoke all on function public.admin_linked_dishes() from public, anon;
grant execute on function public.admin_linked_dishes() to authenticated, service_role;

-- Returns 'linked', 'not_found', or 'invalid' (same dish, the target is itself linked, or
-- other dishes already point at p_dish_id).
create or replace function public.admin_link_dish(p_dish_id bigint, p_to_dish_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_dish_admin() then
    raise exception 'dashboard admins only';
  end if;
  if not exists (select 1 from public.dishes where id = p_dish_id)
    or not exists (select 1 from public.dishes where id = p_to_dish_id) then
    return 'not_found';
  end if;
  if p_dish_id = p_to_dish_id
    or exists (select 1 from public.dishes where id = p_to_dish_id and linked_to is not null)
    or exists (select 1 from public.dishes where linked_to = p_dish_id) then
    return 'invalid';
  end if;

  update public.dishes
  set linked_to = p_to_dish_id,
      linked_at = now(),
      linked_by = coalesce(lower(auth.jwt() ->> 'email'), 'admin cli')
  where id = p_dish_id;
  return 'linked';
end;
$$;

revoke all on function public.admin_link_dish(bigint, bigint) from public, anon;
grant execute on function public.admin_link_dish(bigint, bigint) to authenticated, service_role;

-- Returns 'unlinked' or 'not_found'.
create or replace function public.admin_unlink_dish(p_dish_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_dish_admin() then
    raise exception 'dashboard admins only';
  end if;

  update public.dishes
  set linked_to = null, linked_at = null, linked_by = null
  where id = p_dish_id and linked_to is not null;
  return case when found then 'unlinked' else 'not_found' end;
end;
$$;

revoke all on function public.admin_unlink_dish(bigint) from public, anon;
grant execute on function public.admin_unlink_dish(bigint) to authenticated, service_role;

-- Returns 'dismissed' or 'not_found'.
create or replace function public.admin_dismiss_dish_rename(p_dish_id bigint, p_other_dish_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_dish_admin() then
    raise exception 'dashboard admins only';
  end if;
  if not exists (select 1 from public.dishes where id = p_dish_id)
    or not exists (select 1 from public.dishes where id = p_other_dish_id) then
    return 'not_found';
  end if;

  insert into public.dish_rename_dismissals (dish_id, other_dish_id, dismissed_by)
  values (p_dish_id, p_other_dish_id, coalesce(lower(auth.jwt() ->> 'email'), 'admin cli'))
  on conflict (dish_id, other_dish_id) do nothing;
  return 'dismissed';
end;
$$;

revoke all on function public.admin_dismiss_dish_rename(bigint, bigint) from public, anon;
grant execute on function public.admin_dismiss_dish_rename(bigint, bigint) to authenticated, service_role;
