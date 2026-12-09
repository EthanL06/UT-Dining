create or replace function public.sync_versions()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'places', md5(
      coalesce((select jsonb_agg(to_jsonb(row) order by row.id)::text from public.location as row), '')
      || '|' ||
      coalesce((select jsonb_agg(to_jsonb(row) order by row.id)::text from public.location_type as row), '')
    ),
    'app_information', md5(
      coalesce((select jsonb_agg(to_jsonb(row) order by row.id)::text from public.app_information as row), '')
    ),
    'inbox', md5(
      coalesce((select jsonb_agg(to_jsonb(row) order by row.id)::text from public.notifications as row), '')
      || '|' ||
      coalesce((select jsonb_agg(to_jsonb(row) order by row.id)::text from public.notification_types as row), '')
    ),
    'dish_scores', md5(
      coalesce(
        (
          select jsonb_agg(to_jsonb(row) order by row.location_id, row.dish, row.liked, row.total)::text
          from public.dish_scores() as row
        ),
        ''
      )
    )
  );
$$;

revoke all on function public.sync_versions() from public;
grant execute on function public.sync_versions() to anon, authenticated, service_role;
