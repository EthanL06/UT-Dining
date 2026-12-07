import { log } from '../_shared/log.ts';
import 'jsr:@supabase/functions-js@2.120.0/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { json } from '../_shared/push.ts';
import {
  createPushQueue,
  drainThenHandOff,
  INLINE_BUDGET_MS,
  type PushReport,
  toReport,
} from '../_shared/push-queue.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const queue = createPushQueue(supabase);

Deno.serve(async (_req) => {
  try {
    const deadline = Date.now() + INLINE_BUDGET_MS;
    const now = new Date().toISOString();
    const { data: due, error: queryError } = await supabase
      .from('notifications')
      .select('id, title, body, redirect_url, type, scheduled_at')
      .not('scheduled_at', 'is', null)
      .eq('sent', false)
      .lte('scheduled_at', now)
      .order('scheduled_at');

    if (queryError) {
      log.error('Failed to query scheduled notifications:', queryError);
      return json({ error: 'Failed to query scheduled notifications' }, 500);
    }
    if (!due || due.length === 0) {
      return json({ success: true, message: 'No scheduled notifications are due', processed: 0 });
    }

    const jobs: { id: string; scheduled_at: string | null; job_id: string }[] = [];
    for (const notification of due) {
      const { data: claimed, error: claimError } = await supabase
        .from('notifications')
        .update({ sent: true })
        .eq('id', notification.id)
        .eq('sent', false)
        .select('id');
      if (claimError) {
        log.error(`Failed to claim notification ${notification.id}:`, claimError);
        continue;
      }
      if (!claimed || claimed.length === 0) continue;

      try {
        const job = await queue.enqueue({
          kind: 'broadcast',
          title: notification.title,
          body: notification.body,
          data: {
            redirect_url: notification.redirect_url,
            type: notification.type,
            sent_at: new Date().toISOString(),
          },
          notificationId: notification.id,
        });
        jobs.push({ id: notification.id, scheduled_at: notification.scheduled_at, ...job });
      } catch (error) {
        log.error(`Failed to queue notification ${notification.id}:`, error);
        await supabase.from('notifications').update({ sent: false }).eq('id', notification.id);
      }
    }

    if (jobs.length > 0) {
      await drainThenHandOff(queue, { accessToken: Deno.env.get('EXPO_ACCESS_TOKEN'), deadline });
    }

    const processed: (PushReport & { id: string; scheduled_at: string | null })[] = [];
    for (const job of jobs) {
      processed.push({
        id: job.id,
        scheduled_at: job.scheduled_at,
        ...toReport(await queue.summary(job.job_id)),
      });
    }

    log.info('Scheduled push run:', JSON.stringify(processed));
    return json({ success: true, processed: processed.length, notifications: processed });
  } catch (error) {
    log.error('Unexpected error:', error);
    return json({ error: 'Internal server error' }, 500);
  }
});
