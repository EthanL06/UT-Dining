-- Every scrape used to delete and re-insert each menu and bump menu.updated_at, even when UT's
-- menu had not changed. The app re-downloads a whole menu day whenever updated_at changes, so
-- every phone downloaded every cached day again after each scrape (about 1.3 GB of egress a day
-- on 2.0.0). Now a menu is rewritten only when its scraped content changed. content_hash holds
-- the md5 of the scraped menu JSON, and scraped_at records the last scrape that saw the menu, so
-- the status page and dashboard still know when the scraper last ran.

alter table public.menu add column if not exists content_hash text;
alter table public.menu add column if not exists scraped_at timestamptz;

create or replace function public.insert_location_and_menus(arg_data jsonb)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_location_id uuid;
  v_date date := (arg_data->>'date')::date;
  v_hash text;
  v_existing_hash text;
  new_menu_id bigint;
  new_menu_cat_id bigint;
  new_food_item_id bigint;
  nutrit_id bigint;
  allerg_id bigint;
  menu_item jsonb;
  menu_cat_item jsonb;
  food_item jsonb;
  nutrition jsonb;
begin
  select id into v_location_id
  from location
  where lower(name) = lower(arg_data->>'locationName')
     or lower(colloquial_name) = lower(arg_data->>'locationName');

  if v_location_id is null then
    insert into location (name, updated_at)
    values (arg_data->>'locationName', now())
    returning id into v_location_id;
  end if;

  if v_location_id is null then
    raise exception 'Failed to insert or resolve location for name %', arg_data->>'locationName';
  end if;

  for menu_item in select * from jsonb_array_elements(arg_data->'menus') loop
    v_hash := md5(menu_item::text);
    new_menu_id := null;
    v_existing_hash := null;

    select id, content_hash into new_menu_id, v_existing_hash
    from menu
    where name = menu_item->>'type'
      and date = v_date
      and location_id = v_location_id;

    if new_menu_id is not null and v_existing_hash = v_hash then
      update menu set scraped_at = now() where id = new_menu_id;
      continue;
    end if;

    insert into menu (location_id, name, date, updated_at, content_hash, scraped_at)
    values (v_location_id, menu_item->>'type', v_date, now(), v_hash, now())
    on conflict (name, date, location_id) do update
    set updated_at = now(), content_hash = excluded.content_hash, scraped_at = now()
    returning id into new_menu_id;

    if new_menu_id is null then
      raise exception 'Failed to insert menu for location_id %', v_location_id;
    end if;

    delete from menu_category
    where menu_id = new_menu_id;

    for menu_cat_item in select * from jsonb_array_elements(menu_item->'menuCategories') loop
      insert into menu_category (title, menu_id)
      values (menu_cat_item->>'categoryName', new_menu_id)
      returning id into new_menu_cat_id;

      if new_menu_cat_id is null then
        raise exception 'Failed to insert menu category for menu_id %', new_menu_id;
      end if;

      for food_item in select * from jsonb_array_elements(menu_cat_item->'foods') loop
        nutrition := food_item->'nutrition';

        insert into food_item (name, link, menu_category_id)
        values (food_item->>'name', food_item->>'link', new_menu_cat_id)
        returning id into new_food_item_id;

        if new_food_item_id is null then
          raise exception 'Failed to insert food item for menu_category_id %', new_menu_cat_id;
        end if;

        insert into nutrition (
          food_item_id, serving_size, calories, total_fat, saturated_fat,
          trans_fat, cholesterol, sodium, total_carbohydrates, dietary_fiber,
          total_sugars, protein, vitamin_d, calcium, iron, potassium, ingredients
        ) values (
          new_food_item_id,
          nutrition->>'servingSize', nutrition->>'calories', nutrition->>'totalFat',
          nutrition->>'saturatedFat', nutrition->>'transFat', nutrition->>'cholesterol',
          nutrition->>'sodium', nutrition->>'totalCarbohydrates', nutrition->>'dietaryFiber',
          nutrition->>'totalSugars', nutrition->>'protein', nutrition->>'vitaminD',
          nutrition->>'calcium', nutrition->>'iron', nutrition->>'potassium',
          nutrition->>'ingredients'
        )
        returning id into nutrit_id;

        if nutrit_id is null then
          raise exception 'Failed to insert nutrition for food_item_id %', new_food_item_id;
        end if;

        insert into allergens (
          food_item_id, beef, egg, fish, milk, peanuts, pork, shellfish,
          soy, tree_nuts, wheat, sesame_seeds, vegan, vegetarian, halal
        ) values (
          new_food_item_id,
          (food_item#>'{allergens,beef}')::boolean,
          (food_item#>'{allergens,egg}')::boolean,
          (food_item#>'{allergens,fish}')::boolean,
          (food_item#>'{allergens,milk}')::boolean,
          (food_item#>'{allergens,peanuts}')::boolean,
          (food_item#>'{allergens,pork}')::boolean,
          (food_item#>'{allergens,shellfish}')::boolean,
          (food_item#>'{allergens,soy}')::boolean,
          (food_item#>'{allergens,tree_nuts}')::boolean,
          (food_item#>'{allergens,wheat}')::boolean,
          (food_item#>'{allergens,sesame_seeds}')::boolean,
          (food_item#>'{allergens,vegan}')::boolean,
          (food_item#>'{allergens,vegetarian}')::boolean,
          (food_item#>'{allergens,halal}')::boolean
        )
        returning id into allerg_id;

        if allerg_id is null then
          raise exception 'Failed to insert allergens for food_item_id %', new_food_item_id;
        end if;

        update food_item
        set nutrition_id = nutrit_id, allergens_id = allerg_id
        where id = new_food_item_id;
      end loop;
    end loop;
  end loop;

  return true;
end;
$$;

create or replace function public.public_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (timezone('America/Chicago', now()))::date as today
  ),
  days as (
    select day::date as date
    from bounds, generate_series(bounds.today - 13, bounds.today + 3, interval '1 day') as day
  ),
  menus as (
    select menu.date, array_agg(distinct menu.location_id) as location_ids
    from public.menu as menu, bounds
    where menu.date between bounds.today - 13 and bounds.today + 3
      and menu.location_id is not null
    group by menu.date
  )
  select jsonb_build_object(
    'checked_at', now(),
    'today', (select today from bounds),
    'latest_menu_date', (select max(menu.date) from public.menu as menu),
    'oldest_menu_date', (select min(menu.date) from public.menu as menu),
    'last_menu_write', (
      select greatest(max(menu.updated_at), max(menu.scraped_at)) from public.menu as menu
    ),
    'days', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'date', days.date,
            'location_ids', coalesce(to_jsonb(menus.location_ids), '[]'::jsonb)
          )
          order by days.date
        ),
        '[]'::jsonb
      )
      from days
      left join menus on menus.date = days.date
    )
  );
$$;

create or replace function public.admin_menu_freshness()
returns table (location_id uuid, location_name text, last_menu_write timestamptz, latest_menu_date date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_dashboard_admin() then
    raise exception 'Only admins can read menu freshness'
      using errcode = 'insufficient_privilege';
  end if;

  return query
  select
    location.id,
    location.name,
    greatest(max(menu.updated_at), max(menu.scraped_at)),
    max(menu.date)
  from public.location as location
  left join public.menu as menu on menu.location_id = location.id
  where location.has_menus
  group by location.id, location.name, location.display_order
  order by location.display_order, location.name;
end;
$$;
