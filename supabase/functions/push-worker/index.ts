import { log } from '../_shared/log.ts';
import 'jsr:@supabase/functions-js@2.120.0/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { createCallerCheck } from '../_shared/callers.ts';
import { json } from '../_shared/push.ts';
import {
  checkReceipts,
  createPushQueue,
  drainThenHandOff,
  WORKER_BUDGET_MS,
} from '../_shared/push-queue.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const queue = createPushQueue(supabase);
const isAllowedCaller = createCallerCheck({ supabaseUrl, serviceRoleKey, allowAdmins: false });

Deno.serve(async (req) => {
  if (!(await isAllowedCaller(req))) return json({ error: 'Forbidden' }, 403);

  const deadline = Date.now() + WORKER_BUDGET_MS;
  const options = { accessToken: Deno.env.get('EXPO_ACCESS_TOKEN'), deadline };
  try {
    const sent = await drainThenHandOff(queue, options);
    const receipts = await checkReceipts(queue, options);
    log.info('Push worker run:', JSON.stringify({ ...sent, receipts }));
    return json({ success: true, ...sent, receipts });
  } catch (error) {
    log.error('Push worker failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Push worker failed' }, 500);
  }
});
