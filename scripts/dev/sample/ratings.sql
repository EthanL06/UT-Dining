delete from auth.users where raw_app_meta_data ->> 'sample_voter' = 'true';

insert into auth.users (id, instance_id, aud, role, is_anonymous, raw_app_meta_data, created_at, updated_at)
select
  gen_random_uuid(),
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  true,
  jsonb_build_object('sample_voter', true, 'n', n),
  now() - interval '3 days',
  now() - interval '3 days'
from generate_series(1, 40) as n;

with scores (dish, liked, total) as (
  values
    ('scrambled eggs', 38, 40),
    ('grilled chicken breast', 30, 34),
    ('beef lasagna', 15, 20),
    ('chicken tikka masala', 11, 14),
    ('black bean burger', 4, 12),
    ('seasoned fries', 7, 9),
    ('pork pozole', 8, 10)
),
voters as (
  select id, (raw_app_meta_data ->> 'n')::integer as n
  from auth.users
  where raw_app_meta_data ->> 'sample_voter' = 'true'
)
insert into public.dish_ratings (location_id, dish, user_id, value, created_at, updated_at)
select
  place.id,
  scores.dish,
  voters.id,
  case when voters.n <= scores.liked then 1 else -1 end,
  now() - interval '2 days',
  now() - interval '2 days'
from scores
join voters on voters.n <= scores.total
cross join public.location as place
where place.name = 'J2 Dining';
