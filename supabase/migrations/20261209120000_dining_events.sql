create table if not exists public.dining_events (
  slug text primary key,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  location_text text,
  location_ids uuid[] not null default '{}',
  image_url text,
  image_alt text,
  source_url text not null,
  calendar_url text,
  updated_at timestamptz not null default now(),
  constraint dining_events_ends_after_start check (ends_at >= starts_at)
);

create index if not exists dining_events_ends_at_idx on public.dining_events (ends_at);

alter table public.dining_events enable row level security;

revoke all on public.dining_events from anon, authenticated;
grant select on public.dining_events to anon, authenticated;
grant select, insert, update, delete on public.dining_events to service_role;

drop policy if exists "Anyone can read dining events" on public.dining_events;
create policy "Anyone can read dining events"
  on public.dining_events
  for select
  to anon, authenticated
  using (true);
