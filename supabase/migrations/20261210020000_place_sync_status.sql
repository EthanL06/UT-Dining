create table if not exists public.place_sync_status (
  id text primary key default 'places' check (id = 'places'),
  checked_at timestamptz not null default now(),
  synced integer not null default 0,
  unchecked_places text[] not null default '{}'
);

alter table public.place_sync_status enable row level security;

revoke all on public.place_sync_status from anon, authenticated;
grant select on public.place_sync_status to anon, authenticated;
grant all on public.place_sync_status to service_role;

drop policy if exists "Anyone can read place sync status" on public.place_sync_status;
create policy "Anyone can read place sync status"
  on public.place_sync_status
  for select
  to anon, authenticated
  using (true);
