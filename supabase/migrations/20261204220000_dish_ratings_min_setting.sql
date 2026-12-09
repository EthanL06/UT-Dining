alter table public.app_information
  add column if not exists min_dish_ratings integer not null default 1
  constraint app_information_min_dish_ratings_positive check (min_dish_ratings >= 1);

create or replace function private.counted_dish_ratings()
returns table (location_id uuid, dish text, value smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select rating.location_id, rating.dish, rating.value
  from public.dish_ratings as rating
  where not exists (
    select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
  );
$$;

revoke all on function private.counted_dish_ratings() from public, anon, authenticated;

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
  having count(*) >= coalesce(
    (
      select info.min_dish_ratings
      from public.app_information as info
      order by info.created_at
      limit 1
    ),
    1
  );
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
  with marked as (
    select
      rating.location_id,
      rating.dish,
      rating.value,
      rating.updated_at,
      not exists (
        select 1 from public.dish_rating_flags as flag where flag.user_id = rating.user_id
      ) as counted
    from public.dish_ratings as rating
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
