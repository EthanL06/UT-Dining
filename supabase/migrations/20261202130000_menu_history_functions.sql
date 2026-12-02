CREATE OR REPLACE FUNCTION public.get_menu_calendar()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('date', days.date, 'version', days.version, 'locations', days.locations)
      ORDER BY days.date
    ),
    '[]'::jsonb
  )
  FROM (
    SELECT
      menu.date,
      md5(string_agg(menu.id::text || ':' || COALESCE(menu.updated_at::text, ''), '|' ORDER BY menu.id)) AS version,
      jsonb_agg(DISTINCT menu.location_id) FILTER (WHERE menu.location_id IS NOT NULL) AS locations
    FROM menu
    WHERE menu.date IS NOT NULL
    GROUP BY menu.date
  ) AS days;
$$;

CREATE OR REPLACE FUNCTION public.get_menu_day(arg_date date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      to_jsonb(m) || jsonb_build_object(
        'menu_category',
        (
          SELECT COALESCE(
            jsonb_agg(
              to_jsonb(c) || jsonb_build_object(
                'food_item',
                (
                  SELECT COALESCE(
                    jsonb_agg(
                      to_jsonb(f) || jsonb_build_object('nutrition', to_jsonb(n), 'allergens', to_jsonb(a))
                      ORDER BY f.id
                    ),
                    '[]'::jsonb
                  )
                  FROM food_item f
                  LEFT JOIN nutrition n ON n.id = f.nutrition_id
                  LEFT JOIN allergens a ON a.id = f.allergens_id
                  WHERE f.menu_category_id = c.id
                )
              )
              ORDER BY c.id
            ),
            '[]'::jsonb
          )
          FROM menu_category c
          WHERE c.menu_id = m.id
        )
      )
      ORDER BY m.id
    ),
    '[]'::jsonb
  )
  FROM menu m
  WHERE m.date = arg_date;
$$;

REVOKE EXECUTE ON FUNCTION public.get_menu_calendar() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_menu_day(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_menu_calendar() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_menu_day(date) TO anon, authenticated, service_role;
