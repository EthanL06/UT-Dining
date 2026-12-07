alter table public.app_information
  add column if not exists feature_switches jsonb not null default '{}'::jsonb
    constraint app_information_feature_switches_object check (jsonb_typeof(feature_switches) = 'object'),
  add column if not exists update_message text
    constraint app_information_update_message_length check (char_length(update_message) between 1 and 300);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.feature_enabled(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select case jsonb_typeof(info.feature_switches -> p_name)
        when 'boolean' then (info.feature_switches ->> p_name)::boolean
        else true
      end
      from public.app_information as info
      order by info.created_at
      limit 1
    ),
    true
  );
$$;

revoke all on function private.feature_enabled(text) from public, anon, authenticated;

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
  where private.feature_enabled('ratings')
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

create or replace function public.favorite_alert_matches(p_date date)
returns table (device_id text, push_token text, matches jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with wanted as (
    select
      favorites.device_id,
      devices.push_token,
      item ->> 'name' as name,
      item ->> 'location' as location
    from public.device_favorites as favorites
    join public.user_devices as devices
      on devices.device_id = favorites.device_id and devices.push_token is not null
    cross join lateral jsonb_array_elements(favorites.favorites) as item
    where not exists (
      select 1
      from public.favorite_alert_sends as sends
      where sends.device_id = favorites.device_id and sends.alert_date = p_date
    )
  ),
  served as (
    select
      lower(food.name) as name,
      place.name as location,
      array_agg(distinct menu.name order by menu.name)
        filter (where menu.name is not null) as menus
    from public.menu as menu
    join public.location as place on place.id = menu.location_id
    join public.menu_category as category on category.menu_id = menu.id
    join public.food_item as food on food.menu_category_id = category.id
    where menu.date = p_date and food.name is not null and place.name is not null
    group by lower(food.name), place.name
  )
  select
    wanted.device_id,
    min(wanted.push_token) as push_token,
    jsonb_agg(
      jsonb_build_object(
        'name', wanted.name,
        'location', wanted.location,
        'menus', coalesce(to_jsonb(served.menus), '[]'::jsonb)
      )
      order by wanted.location, wanted.name
    ) as matches
  from wanted
  join served on served.name = lower(wanted.name) and served.location = wanted.location
  where private.feature_enabled('favorite_alerts')
  group by wanted.device_id;
$$;

revoke all on function public.favorite_alert_matches(date) from public, anon, authenticated;
grant execute on function public.favorite_alert_matches(date) to service_role;
