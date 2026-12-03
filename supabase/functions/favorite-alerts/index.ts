import { log } from '../_shared/log.ts';
import 'jsr:@supabase/functions-js@2.120.0/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { createCallerCheck } from '../_shared/callers.ts';
import {
  centralClock,
  FAVORITE_ALERT_TYPE,
  type FavoriteMatch,
  favoriteAlertMessage,
  isAlertHour,
} from '../_shared/favorite-alerts.ts';
import {
  checkReceiptsLater,
  createDeviceStore,
  json,
  type PushMessage,
  pruneDeadTokens,
  sendMessages,
} from '../_shared/push.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const devices = createDeviceStore(supabase);
const isAllowedCaller = createCallerCheck({ supabaseUrl, serviceRoleKey, anonKey });

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface RunRecord {
  alert_date: string;
  devices: number;
  accepted?: number;
  rejected?: number;
  failed_batches?: number;
  removed_tokens?: number;
  errors?: string[];
}

const recordRun = async (run: RunRecord) => {
  const { error } = await supabase.from('favorite_alert_runs').insert(run);
  if (error) log.error('Failed to record the favorite alerts run:', error);
};

interface MatchRow {
  device_id: string;
  push_token: string;
  matches: FavoriteMatch[];
}

Deno.serve(async (req) => {
  if (!(await isAllowedCaller(req))) return json({ error: 'Forbidden' }, 403);

  const payload = (await req.json().catch(() => ({}))) ?? {};
  const now = new Date();
  if (payload.scheduled === true && !isAlertHour(now)) {
    return json({ success: true, skipped: 'Favorite alerts only go out at 8 AM Central' });
  }

  const date = typeof payload.date === 'string' ? payload.date : centralClock(now).date;
  if (!DATE_PATTERN.test(date)) return json({ error: 'date must be YYYY-MM-DD' }, 400);
  const onlyDevice = typeof payload.device_id === 'string' ? payload.device_id : null;
  const dryRun = payload.dry_run === true;

  const { data, error } = await supabase.rpc('favorite_alert_matches', { p_date: date });
  if (error) {
    log.error('Failed to find favorite matches:', error);
    if (!dryRun) {
      await recordRun({ alert_date: date, devices: 0, failed_batches: 1, errors: [error.message] });
    }
    return json({ error: 'Failed to find favorite matches' }, 500);
  }

  const rows = ((data ?? []) as MatchRow[]).filter(
    (row) => onlyDevice === null || row.device_id === onlyDevice,
  );
  const deviceByToken = new Map<string, MatchRow>();
  const messages: PushMessage[] = [];
  for (const row of rows) {
    const alert = favoriteAlertMessage(row.matches);
    if (!alert || deviceByToken.has(row.push_token)) continue;
    deviceByToken.set(row.push_token, row);
    messages.push({
      to: row.push_token,
      title: alert.title,
      body: alert.body,
      data: {
        type: FAVORITE_ALERT_TYPE,
        audience: 'personal',
        redirect_url: alert.redirect,
        sent_at: now.toISOString(),
      },
    });
  }

  if (dryRun) {
    return json({
      success: true,
      date,
      devices: messages.length,
      preview: messages.slice(0, 5).map(({ title, body, data }) => ({ title, body, data })),
    });
  }
  if (messages.length === 0) {
    await recordRun({ alert_date: date, devices: 0 });
    return json({ success: true, date, devices: 0 });
  }

  const pushOptions = { accessToken: Deno.env.get('EXPO_ACCESS_TOKEN') };
  const { report, deadTokens, acceptedTokens, tickets } = await sendMessages(messages, pushOptions);
  checkReceiptsLater(devices, tickets, pushOptions);

  const sends = acceptedTokens.flatMap((token) => {
    const row = deviceByToken.get(token);
    return row ? [{ device_id: row.device_id, alert_date: date, matches: row.matches.length }] : [];
  });
  if (sends.length > 0) {
    const { error: logError } = await supabase
      .from('favorite_alert_sends')
      .upsert(sends, { onConflict: 'device_id,alert_date' });
    if (logError) report.errors.push(`Failed to record sends: ${logError.message}`);
  }
  if (deadTokens.length > 0) {
    try {
      report.removedTokens = await pruneDeadTokens(devices, deadTokens);
    } catch (pruneError) {
      report.errors.push(pruneError instanceof Error ? pruneError.message : String(pruneError));
    }
  }

  await recordRun({
    alert_date: date,
    devices: messages.length,
    accepted: report.accepted,
    rejected: report.rejected,
    failed_batches: report.failedBatches,
    removed_tokens: report.removedTokens,
    errors: report.errors,
  });
  log.info('Favorite alerts run:', JSON.stringify({ date, ...report }));
  return json({ success: true, date, devices: messages.length, ...report });
});
