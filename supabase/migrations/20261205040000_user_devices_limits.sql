-- Push registration limits (issue #385). Most people use the app on UT Wi-Fi, which shares
-- a few public addresses, so nothing here looks at the IP. The shipped app inserts and
-- updates user_devices directly, so the checks live in a trigger rather than an RPC:
-- device IDs must be 8 to 128 characters, push tokens must be Expo push tokens, the
-- server sets created_at and updated_at, and at most 100 new devices can register in any
-- minute across the whole app. An upsert of a phone that is already registered is never
-- capped. A new phone that hits the cap registers on its next launch.

create index if not exists user_devices_created_at_idx
  on public.user_devices (created_at desc);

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

drop trigger if exists check_user_device on public.user_devices;
create trigger check_user_device
before insert or update on public.user_devices
for each row execute function public.check_user_device();
