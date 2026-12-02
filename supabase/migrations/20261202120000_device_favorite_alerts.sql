-- Favorite dish alerts: each phone can share its favorites (dish and dining hall names,
-- keyed only by its random device id) so the favorite-alerts edge function can push
-- "your favorite is on today's menu" to just that phone. Nothing here is readable by
-- anon or authenticated; the app writes through set_device_favorites only.

create table if not exists public.device_favorites (
  device_id text primary key,
  favorites jsonb not null default '[]'::jsonb,
  updated_at timestamp with time zone not null default now(),
  constraint device_favorites_is_array check (jsonb_typeof(favorites) = 'array'),
  constraint device_favorites_size check (jsonb_array_length(favorites) <= 500)
);

alter table public.device_favorites enable row level security;
revoke all on table public.device_favorites from anon, authenticated;

create table if not exists public.favorite_alert_sends (
  device_id text not null,
  alert_date date not null,
  matches integer not null default 0,
  sent_at timestamp with time zone not null default now(),
  primary key (device_id, alert_date)
);

alter table public.favorite_alert_sends enable row level security;
revoke all on table public.favorite_alert_sends from anon, authenticated;

create or replace function public.set_device_favorites(p_device_id text, p_favorites jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned jsonb;
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 128 then
    raise exception 'device id must be 8 to 128 characters';
  end if;
  if p_favorites is null or jsonb_typeof(p_favorites) <> 'array' then
    raise exception 'favorites must be an array';
  end if;

  select coalesce(jsonb_agg(distinct entry), '[]'::jsonb)
  into cleaned
  from (
    select jsonb_build_object(
      'name', left(btrim(item ->> 'name'), 200),
      'location', left(btrim(item ->> 'location'), 200)
    ) as entry
    from (select item from jsonb_array_elements(p_favorites) as item limit 500) as items
    where jsonb_typeof(item) = 'object'
      and coalesce(btrim(item ->> 'name'), '') <> ''
      and coalesce(btrim(item ->> 'location'), '') <> ''
  ) as entries;

  if jsonb_array_length(cleaned) = 0 then
    delete from public.device_favorites where device_id = p_device_id;
    return 0;
  end if;

  insert into public.device_favorites (device_id, favorites, updated_at)
  values (p_device_id, cleaned, now())
  on conflict (device_id) do update
    set favorites = excluded.favorites, updated_at = excluded.updated_at;

  return jsonb_array_length(cleaned);
end;
$$;

revoke all on function public.set_device_favorites(text, jsonb) from public;
grant execute on function public.set_device_favorites(text, jsonb) to anon, authenticated, service_role;

-- One row per phone that has a favorite on p_date's menus and was not alerted that day.
-- Dish names match without case; dining halls match by name, like the app's favorites.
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
  group by wanted.device_id;
$$;

revoke all on function public.favorite_alert_matches(date) from public, anon, authenticated;
grant execute on function public.favorite_alert_matches(date) to service_role;

-- Calls the favorite-alerts edge function at 13:05 and 14:05 UTC. The function only
-- sends during the 8 AM Central hour, so exactly one of the two runs sends, summer or
-- winter, and favorite_alert_sends keeps a phone to one alert a day.
--
-- Nothing is called until these Vault secrets exist (set them per project, never in a
-- migration):
--   favorite_alerts_url   https://<ref>.supabase.co/functions/v1/favorite-alerts
--   favorite_alerts_key   a secret key (sb_secret_...) of the same project

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.dispatch_favorite_alerts()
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
  where name = 'favorite_alerts_url';

  select decrypted_secret into secret
  from vault.decrypted_secrets
  where name = 'favorite_alerts_key';

  if endpoint is null or secret is null then
    return null;
  end if;

  return net.http_post(
    url := endpoint,
    body := jsonb_build_object('scheduled', true),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || secret,
      'Content-Type', 'application/json'
    ),
    timeout_milliseconds := 60000
  );
end;
$$;

revoke all on function private.dispatch_favorite_alerts() from public, anon, authenticated;

select cron.schedule(
  'favorite-alerts',
  '5 13,14 * * *',
  'select private.dispatch_favorite_alerts()'
);
