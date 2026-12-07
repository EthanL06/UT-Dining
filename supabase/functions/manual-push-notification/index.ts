import { log } from '../_shared/log.ts';
import 'jsr:@supabase/functions-js@2.120.0/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { createCallerCheck } from '../_shared/callers.ts';
import { json } from '../_shared/push.ts';
import { createPushQueue, type EnqueueRequest, sendJob, toReport } from '../_shared/push-queue.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
if (!supabaseUrl || !serviceRoleKey || !anonKey) {
  throw new Error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY must be set');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const queue = createPushQueue(supabase);
const isAllowedCaller = createCallerCheck({ supabaseUrl, serviceRoleKey, anonKey });

const MAX_TARGETED_DEVICES = 20;

const send = async (request: EnqueueRequest, title: string, body: string) => {
  const report = toReport(
    await sendJob(queue, request, { accessToken: Deno.env.get('EXPO_ACCESS_TOKEN') }),
  );
  log.info(`${request.kind} push run:`, JSON.stringify(report));
  return json({ success: true, sent: report.accepted, title, body, ...report });
};

Deno.serve(async (req) => {
  if (!(await isAllowedCaller(req))) return json({ error: 'Forbidden' }, 403);

  const { title, body, redirect_url, type, device_ids } = await req.json();

  if (typeof title !== 'string' || typeof body !== 'string' || !title.trim() || !body.trim()) {
    return json({ error: 'title and body must be non-empty strings' }, 400);
  }
  if (!type) return json({ error: 'Missing required field: type (UUID)' }, 400);

  const data = { redirect_url, type, sent_at: new Date().toISOString() };

  if (device_ids !== undefined) {
    const ids = Array.isArray(device_ids)
      ? [...new Set(device_ids.filter((id): id is string => typeof id === 'string' && !!id))]
      : [];
    if (ids.length === 0 || ids.length > MAX_TARGETED_DEVICES) {
      return json({ error: `device_ids must list 1 to ${MAX_TARGETED_DEVICES} device ids` }, 400);
    }
    try {
      return await send(
        { kind: 'targeted', title, body, data: { ...data, audience: 'personal' }, deviceIds: ids },
        title,
        body,
      );
    } catch (error) {
      log.error('Failed to send targeted push:', error);
      return json({ error: error instanceof Error ? error.message : 'Failed to send' }, 500);
    }
  }

  const { data: inserted, error: insertError } = await supabase
    .from('notifications')
    .insert({ title, body, redirect_url, sent: true, type })
    .select('id')
    .single();

  if (insertError) {
    log.error('Failed to insert notification:', insertError);
    return json({ error: 'Failed to record notification', details: insertError }, 500);
  }

  try {
    return await send(
      { kind: 'broadcast', title, body, data, notificationId: inserted.id },
      title,
      body,
    );
  } catch (error) {
    log.error('Failed to send manual push:', error);
    return json({ error: error instanceof Error ? error.message : 'Failed to send' }, 500);
  }
});
