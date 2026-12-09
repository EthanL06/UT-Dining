import 'jsr:@supabase/functions-js@2.120.0/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { createCallerCheck } from '../_shared/callers.ts';
import { crowdQuery, syncWindows, toActivityRows } from '../_shared/crowd.ts';
import { log } from '../_shared/log.ts';
import { json } from '../_shared/push.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
}

const posthog = {
  key: Deno.env.get('ADMIN_POSTHOG_API_KEY'),
  project: Deno.env.get('ADMIN_POSTHOG_PROJECT_ID'),
  host: Deno.env.get('ADMIN_POSTHOG_HOST') ?? 'https://us.posthog.com',
};

const supabase = createClient(supabaseUrl, serviceRoleKey);
const isAllowedCaller = createCallerCheck({ supabaseUrl, serviceRoleKey, allowAdmins: false });

const sync = async (key: string, project: string) => {
  const [{ data: since, error: sinceError }, { data: places, error: placesError }] =
    await Promise.all([
      supabase.rpc('crowd_sync_since'),
      supabase.from('location').select('id, name'),
    ]);
  if (sinceError) throw new Error(sinceError.message);
  if (placesError) throw new Error(placesError.message);

  let saved = 0;
  const windows = syncWindows(typeof since === 'string' ? since : null, Date.now());
  for (const window of windows) {
    const response = await fetch(`${posthog.host}/api/projects/${project}/query/`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', ...crowdQuery(window) } }),
    });
    const body = await response.json().catch(() => null);
    const rows = response.ok ? toActivityRows(body, places ?? []) : null;
    if (!rows) throw new Error(`PostHog answered ${response.status}`);
    const { data, error } = await supabase.rpc('record_crowd_activity', { p_rows: rows });
    if (error) throw new Error(error.message);
    saved += typeof data === 'number' ? data : 0;
  }
  return { windows: windows.length, saved };
};

Deno.serve(async (req) => {
  if (!(await isAllowedCaller(req))) return json({ error: 'Forbidden' }, 403);
  if (!posthog.key || !posthog.project) {
    return json({
      status: 'not_configured',
      missing: ['ADMIN_POSTHOG_API_KEY', 'ADMIN_POSTHOG_PROJECT_ID'],
    });
  }
  try {
    const result = await sync(posthog.key, posthog.project);
    log.info('Crowd sync:', JSON.stringify(result));
    return json({ status: 'ok', ...result });
  } catch (error) {
    log.error('Crowd sync failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Crowd sync failed' }, 500);
  }
});
