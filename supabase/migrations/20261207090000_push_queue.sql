-- Push notifications go through a queue so a send to every phone never has to fit in one
-- edge function call. A push_jobs row is one send (broadcast, targeted or favorite
-- alerts); a push_messages row is one phone in it. The push-worker edge function claims
-- messages in chunks, sends them to Expo in batches of 100, retries 429, 5xx and network
-- errors with a backoff, and reads the push receipts 15 minutes later. Totals land on the
-- job, so push_jobs is the delivery record. Message rows are deleted after 14 days.
--
-- pg_cron job `push-worker` checks every minute for queued messages or receipts that are
-- due and only then calls the push-worker function through pg_net. It reads the Vault
-- secrets push_worker_url and push_worker_key; without them it calls the function next to
-- favorite_alerts_url with favorite_alerts_key, so projects that already send Favorite
-- Alerts need no new secrets.

create table if not exists public.push_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('broadcast', 'targeted', 'favorite')),
  notification_id uuid references public.notifications (id) on delete set null,
  title text,
  body text,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued', 'sending', 'done')),
  total integer not null default 0,
  accepted integer not null default 0,
  rejected integer not null default 0,
  failed integer not null default 0,
  receipts_ok integer not null default 0,
  receipts_error integer not null default 0,
  removed_tokens integer not null default 0,
  errors jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone not null default now(),
  started_at timestamp with time zone,
  finished_at timestamp with time zone
);

create index if not exists push_jobs_created_at_idx on public.push_jobs (created_at desc);
create index if not exists push_jobs_notification_id_idx on public.push_jobs (notification_id);

create table if not exists public.push_messages (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.push_jobs (id) on delete cascade,
  device_id text,
  push_token text not null,
  title text,
  body text,
  data jsonb,
  status text not null default 'queued'
    check (status in ('queued', 'sending', 'accepted', 'rejected', 'failed')),
  attempts smallint not null default 0,
  next_attempt_at timestamp with time zone not null default now(),
  locked_until timestamp with time zone,
  ticket_id text,
  error text,
  sent_at timestamp with time zone,
  receipt text check (receipt in ('ok', 'error')),
  receipt_error text,
  receipt_checked_at timestamp with time zone,
  created_at timestamp with time zone not null default now()
);

create index if not exists push_messages_job_id_idx on public.push_messages (job_id);
create index if not exists push_messages_pending_idx
  on public.push_messages (id)
  where status in ('queued', 'sending');
create index if not exists push_messages_receipts_idx
  on public.push_messages (sent_at)
  where status = 'accepted' and receipt is null and ticket_id is not null;
create index if not exists push_messages_created_at_idx on public.push_messages (created_at);

alter table public.push_jobs enable row level security;
alter table public.push_messages enable row level security;
revoke all on table public.push_jobs from anon, authenticated;
revoke all on table public.push_messages from anon, authenticated;

create or replace function public.enqueue_push_job(
  p_kind text,
  p_title text default null,
  p_body text default null,
  p_data jsonb default '{}'::jsonb,
  p_notification_id uuid default null,
  p_device_ids text[] default null,
  p_messages jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_job uuid;
  queued integer;
begin
  insert into public.push_jobs (kind, title, body, data, notification_id)
  values (p_kind, p_title, p_body, coalesce(p_data, '{}'::jsonb), p_notification_id)
  returning id into new_job;

  if p_messages is not null then
    insert into public.push_messages (job_id, device_id, push_token, title, body, data)
    select distinct on (item.push_token)
      new_job, item.device_id, item.push_token, item.title, item.body, item.data
    from jsonb_to_recordset(p_messages)
      as item (device_id text, push_token text, title text, body text, data jsonb)
    where item.push_token is not null and item.push_token <> ''
    order by item.push_token, item.device_id;
  else
    insert into public.push_messages (job_id, device_id, push_token)
    select distinct on (devices.push_token) new_job, devices.device_id, devices.push_token
    from public.user_devices as devices
    where devices.push_token is not null
      and devices.push_token <> ''
      and (p_device_ids is null or devices.device_id = any (p_device_ids))
    order by devices.push_token, devices.device_id;
  end if;

  get diagnostics queued = row_count;

  update public.push_jobs
  set
    total = queued,
    status = case when queued = 0 then 'done' else 'queued' end,
    finished_at = case when queued = 0 then now() end
  where id = new_job;

  return jsonb_build_object('job_id', new_job, 'total', queued);
end;
$$;

create or replace function public.claim_push_messages(
  p_limit integer,
  p_lease_seconds integer default 120,
  p_max_attempts integer default 5
)
returns table (
  id bigint,
  job_id uuid,
  push_token text,
  title text,
  body text,
  data jsonb,
  attempts smallint
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  update public.push_messages as stale
  set status = 'failed', locked_until = null, error = coalesce(stale.error, 'Gave up after the send timed out')
  where stale.status = 'sending'
    and stale.locked_until < now()
    and stale.attempts >= p_max_attempts;

  return query
  with picked as (
    select pending.id
    from public.push_messages as pending
    where (pending.status = 'queued' and pending.next_attempt_at <= now())
       or (pending.status = 'sending' and pending.locked_until < now())
    order by pending.id
    limit p_limit
    for update skip locked
  ),
  claimed as (
    update public.push_messages as message
    set
      status = 'sending',
      locked_until = now() + make_interval(secs => p_lease_seconds),
      attempts = message.attempts + 1
    from picked
    where message.id = picked.id
    returning message.*
  ),
  started as (
    update public.push_jobs as job
    set status = 'sending', started_at = coalesce(job.started_at, now())
    where job.status = 'queued' and job.id in (select claimed.job_id from claimed)
    returning job.id
  )
  select
    claimed.id,
    claimed.job_id,
    claimed.push_token,
    coalesce(claimed.title, job.title),
    coalesce(claimed.body, job.body),
    job.data || coalesce(claimed.data, '{}'::jsonb),
    claimed.attempts
  from claimed
  join public.push_jobs as job on job.id = claimed.job_id
  order by claimed.id;
end;
$$;

create or replace function private.refresh_push_jobs(p_job_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.push_jobs as job
  set
    accepted = totals.accepted,
    rejected = totals.rejected,
    failed = totals.failed,
    receipts_ok = totals.receipts_ok,
    receipts_error = totals.receipts_error,
    status = case
      when totals.pending > 0 then case when job.status = 'queued' then 'queued' else 'sending' end
      else 'done'
    end,
    finished_at = case when totals.pending > 0 then null else coalesce(job.finished_at, now()) end
  from (
    select
      message.job_id,
      count(*) filter (where message.status = 'accepted') as accepted,
      count(*) filter (where message.status = 'rejected') as rejected,
      count(*) filter (where message.status = 'failed') as failed,
      count(*) filter (where message.receipt = 'ok') as receipts_ok,
      count(*) filter (where message.receipt = 'error') as receipts_error,
      count(*) filter (where message.status in ('queued', 'sending')) as pending
    from public.push_messages as message
    where message.job_id = any (p_job_ids)
    group by message.job_id
  ) as totals
  where job.id = totals.job_id;
$$;

create or replace function private.remove_dead_tokens(p_message_ids bigint[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  with dead as (
    select message.job_id, message.push_token
    from public.push_messages as message
    where message.id = any (p_message_ids)
  ),
  removed as (
    delete from public.user_devices as devices
    using dead
    where devices.push_token = dead.push_token
    returning dead.job_id, dead.push_token
  )
  update public.push_jobs as job
  set removed_tokens = job.removed_tokens + counts.removed
  from (
    select removed.job_id, count(distinct removed.push_token) as removed
    from removed
    group by removed.job_id
  ) as counts
  where job.id = counts.job_id;
end;
$$;

create or replace function public.record_push_results(
  p_results jsonb,
  p_max_attempts integer default 5
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched uuid[];
  dead bigint[];
begin
  with results as (
    select *
    from jsonb_to_recordset(p_results)
      as item (id bigint, outcome text, ticket_id text, error text, retry_after_seconds integer)
  ),
  updated as (
    update public.push_messages as message
    set
      status = case
        when results.outcome = 'accepted' then 'accepted'
        when results.outcome = 'rejected' then 'rejected'
        when results.outcome = 'retry' and message.attempts < p_max_attempts then 'queued'
        else 'failed'
      end,
      ticket_id = coalesce(results.ticket_id, message.ticket_id),
      error = results.error,
      sent_at = case when results.outcome = 'accepted' then now() else message.sent_at end,
      next_attempt_at = case
        when results.outcome = 'retry'
          then now() + make_interval(secs => greatest(coalesce(results.retry_after_seconds, 0), 1))
        else message.next_attempt_at
      end,
      locked_until = null
    from results
    where message.id = results.id and message.status = 'sending'
    returning message.id, message.job_id, message.status, message.error
  )
  select
    array_agg(distinct updated.job_id),
    array_agg(updated.id) filter (
      where updated.status = 'rejected' and updated.error = 'DeviceNotRegistered'
    )
  into touched, dead
  from updated;

  if dead is not null then
    perform private.remove_dead_tokens(dead);
  end if;
  if touched is not null then
    perform private.refresh_push_jobs(touched);
  end if;
end;
$$;

create or replace function public.pending_push_receipts(
  p_limit integer default 300,
  p_min_age_seconds integer default 900
)
returns table (id bigint, ticket_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select message.id, message.ticket_id
  from public.push_messages as message
  where message.status = 'accepted'
    and message.receipt is null
    and message.ticket_id is not null
    and message.sent_at < now() - make_interval(secs => p_min_age_seconds)
    and message.sent_at > now() - interval '1 day'
    and (
      message.receipt_checked_at is null
      or message.receipt_checked_at < now() - make_interval(secs => p_min_age_seconds)
    )
  order by message.sent_at
  limit p_limit;
$$;

create or replace function public.record_push_receipts(p_checked bigint[], p_receipts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched uuid[];
  dead bigint[];
begin
  update public.push_messages as message
  set receipt_checked_at = now()
  where message.id = any (p_checked);

  with receipts as (
    select *
    from jsonb_to_recordset(coalesce(p_receipts, '[]'::jsonb))
      as item (id bigint, receipt text, error text)
  ),
  updated as (
    update public.push_messages as message
    set receipt = receipts.receipt, receipt_error = receipts.error
    from receipts
    where message.id = receipts.id
    returning message.id, message.job_id, message.receipt, message.receipt_error
  )
  select
    array_agg(distinct updated.job_id),
    array_agg(updated.id) filter (
      where updated.receipt = 'error' and updated.receipt_error = 'DeviceNotRegistered'
    )
  into touched, dead
  from updated;

  if dead is not null then
    perform private.remove_dead_tokens(dead);
  end if;
  if touched is not null then
    perform private.refresh_push_jobs(touched);
  end if;
end;
$$;

create or replace function public.push_job_summary(p_job_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'job_id', job.id,
    'status', job.status,
    'total', job.total,
    'accepted', job.accepted,
    'rejected', job.rejected,
    'failed', job.failed,
    'pending', (
      select count(*)
      from public.push_messages as message
      where message.job_id = job.id and message.status in ('queued', 'sending')
    ),
    'removed_tokens', job.removed_tokens,
    'errors', (
      select coalesce(jsonb_agg(distinct message.error), '[]'::jsonb)
      from public.push_messages as message
      where message.job_id = job.id
        and message.error is not null
        and message.error <> 'DeviceNotRegistered'
    )
  )
  from public.push_jobs as job
  where job.id = p_job_id;
$$;

create or replace function private.push_work_due()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.push_messages as message
    where (message.status = 'queued' and message.next_attempt_at <= now())
       or (message.status = 'sending' and message.locked_until < now())
  )
  or exists (select 1 from public.pending_push_receipts(1, 900));
$$;

create or replace function private.dispatch_push_worker(p_force boolean default false)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  endpoint text;
  secret text;
begin
  if not p_force and not private.push_work_due() then
    return null;
  end if;

  select decrypted_secret into endpoint
  from vault.decrypted_secrets
  where name = 'push_worker_url';

  select decrypted_secret into secret
  from vault.decrypted_secrets
  where name = 'push_worker_key';

  if endpoint is null then
    select regexp_replace(decrypted_secret, 'favorite-alerts/?$', 'push-worker') into endpoint
    from vault.decrypted_secrets
    where name = 'favorite_alerts_url';
  end if;

  if secret is null then
    select decrypted_secret into secret
    from vault.decrypted_secrets
    where name = 'favorite_alerts_key';
  end if;

  if endpoint is null or secret is null or endpoint not like '%/push-worker' then
    return null;
  end if;

  return net.http_post(
    url := endpoint,
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || secret,
      'Content-Type', 'application/json'
    ),
    timeout_milliseconds := 150000
  );
end;
$$;

create or replace function public.kick_push_worker()
returns bigint
language sql
security definer
set search_path = ''
as $$
  select private.dispatch_push_worker(true);
$$;

revoke all on function public.enqueue_push_job(text, text, text, jsonb, uuid, text[], jsonb)
  from public, anon, authenticated;
revoke all on function public.claim_push_messages(integer, integer, integer)
  from public, anon, authenticated;
revoke all on function public.record_push_results(jsonb, integer) from public, anon, authenticated;
revoke all on function public.pending_push_receipts(integer, integer)
  from public, anon, authenticated;
revoke all on function public.record_push_receipts(bigint[], jsonb)
  from public, anon, authenticated;
revoke all on function public.push_job_summary(uuid) from public, anon, authenticated;
revoke all on function public.kick_push_worker() from public, anon, authenticated;
revoke all on function private.refresh_push_jobs(uuid[]) from public, anon, authenticated;
revoke all on function private.remove_dead_tokens(bigint[]) from public, anon, authenticated;
revoke all on function private.push_work_due() from public, anon, authenticated;
revoke all on function private.dispatch_push_worker(boolean) from public, anon, authenticated;

grant execute on function public.enqueue_push_job(text, text, text, jsonb, uuid, text[], jsonb)
  to service_role;
grant execute on function public.claim_push_messages(integer, integer, integer) to service_role;
grant execute on function public.record_push_results(jsonb, integer) to service_role;
grant execute on function public.pending_push_receipts(integer, integer) to service_role;
grant execute on function public.record_push_receipts(bigint[], jsonb) to service_role;
grant execute on function public.push_job_summary(uuid) to service_role;
grant execute on function public.kick_push_worker() to service_role;

select cron.unschedule(jobid) from cron.job where jobname in ('push-worker', 'push-messages-cleanup');

select cron.schedule(
  'push-worker',
  '* * * * *',
  'select private.dispatch_push_worker()'
);

select cron.schedule(
  'push-messages-cleanup',
  '30 9 * * *',
  $$delete from public.push_messages where created_at < now() - interval '14 days'$$
);
