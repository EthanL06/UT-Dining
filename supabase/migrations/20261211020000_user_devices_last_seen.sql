alter table public.user_devices
  add column if not exists last_seen_at timestamp with time zone;

create index if not exists user_devices_last_seen_at_idx
  on public.user_devices (last_seen_at)
  where last_seen_at is not null;

create or replace function public.check_user_device()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.device_id is null or length(new.device_id) < 8 or length(new.device_id) > 128 then
    raise exception 'device id must be 8 to 128 characters'
      using errcode = 'check_violation';
  end if;
  if new.push_token is not null
    and new.push_token !~ '^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,}\]$' then
    raise exception 'push token must be an Expo push token'
      using errcode = 'check_violation';
  end if;

  new.updated_at := now();
  new.last_seen_at := now();

  if tg_op = 'INSERT' then
    new.created_at := now();
    if not exists (
      select 1 from public.user_devices as device where device.device_id = new.device_id
    )
    and (
      select count(*) from public.user_devices as device
      where device.created_at > now() - interval '1 minute'
    ) >= 100 then
      raise exception 'too many new devices, try again later'
        using errcode = 'program_limit_exceeded';
    end if;
  else
    new.created_at := old.created_at;
  end if;

  return new;
end;
$$;

revoke all on function public.check_user_device() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'user-devices-expire';

select cron.schedule(
  'user-devices-expire',
  '45 9 * * *',
  $$delete from public.user_devices where last_seen_at < now() - interval '90 days'$$
);
