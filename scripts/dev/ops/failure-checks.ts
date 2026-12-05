import type { Check, SourceResult } from './alert-rules.ts';
import { env, PROD_REF, tryGh } from './github.ts';
import { fetchJson, isoDay } from './ops-fetch.ts';
import { supabaseHeaders, supabaseSql } from './usage-sources.ts';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const TIMER_SLOTS_UTC = ['07:10', '15:25'];
const TIMER_WINDOW_MS = 30 * 60 * 1000;
const TIMER_GRACE_MS = 45 * 60 * 1000;
const EDGE_5XX_MIN = 3;
const EDGE_5XX_RATE = 0.02;
const EDGE_ERROR_LOGS_MIN = 5;
const FUNCTIONS_URL = `https://supabase.com/dashboard/project/${PROD_REF}/functions`;

export interface WorkflowRun {
  id: number;
  event: string;
  display_title: string;
  created_at: string;
  conclusion: string | null;
  html_url: string;
}

export const timerSlots = (now: Date): Date[] => {
  const slots: Date[] = [];
  for (const dayOffset of [1, 0]) {
    const day = new Date(now.getTime() - dayOffset * DAY_MS);
    for (const slot of TIMER_SLOTS_UTC) {
      const [hours = 0, minutes = 0] = slot.split(':').map(Number);
      const at = new Date(
        Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hours, minutes),
      );
      if (at.getTime() <= now.getTime() - TIMER_GRACE_MS && at.getTime() > now.getTime() - DAY_MS) {
        slots.push(at);
      }
    }
  }
  return slots;
};

const isFullScrape = (run: WorkflowRun) => run.display_title === 'Scrape menus';

export const missedTimerSlots = (runs: WorkflowRun[], now: Date): Date[] =>
  timerSlots(now).filter(
    (slot) =>
      !runs.some((run) => {
        const created = Date.parse(run.created_at);
        return (
          run.event === 'workflow_dispatch' &&
          isFullScrape(run) &&
          created >= slot.getTime() - 5 * 60 * 1000 &&
          created <= slot.getTime() + TIMER_WINDOW_MS
        );
      }),
  );

const SCRAPE_EXPECTED_HOURS = 17;

export const scrapeStarted = (runs: WorkflowRun[], now: Date) =>
  runs.some(
    (run) =>
      isFullScrape(run) &&
      Date.parse(run.created_at) > now.getTime() - SCRAPE_EXPECTED_HOURS * HOUR_MS,
  );

const clock = (date: Date) => `${date.toISOString().slice(11, 16)} UTC`;

export const scrapeChecks = (runs: WorkflowRun[], now: Date, cronDetail: string[]): Check[] => {
  const runsUrl = `https://github.com/${env('REPO') ?? 'EthanL06/UT-Dining'}/actions/workflows/scraper.yml`;
  const checks: Check[] = [];
  if (scrapeStarted(runs, now)) {
    checks.push({
      key: 'scrape-missing',
      state: 'clear',
      summary: 'Menu scrapes are starting again.',
    });
  } else {
    checks.push({
      key: 'scrape-missing',
      state: 'firing',
      title: `No menu scrape has started in ${SCRAPE_EXPECTED_HOURS} hours`,
      body: [
        `Neither the GitHub schedule nor the Supabase timer started a full menu scrape in the last ${SCRAPE_EXPECTED_HOURS} hours, so menus in the app are getting old.`,
        '',
        `Runs: ${runsUrl}`,
        '',
        'What to do: start one from the Actions page (Run workflow on main), then check that the workflow is enabled and the `scraper_dispatch_token` in prod Vault has not expired (runbook: Scheduled scrapes).',
      ].join('\n'),
      notes: [
        {
          id: `missing-${isoDay(now)}`,
          text: `Still no full menu scrape in the last ${SCRAPE_EXPECTED_HOURS} hours.`,
        },
      ],
    });
  }
  const missed = missedTimerSlots(runs, now);
  if (missed.length === 0) {
    checks.push({
      key: 'scrape-timer',
      state: 'clear',
      summary: 'The Supabase timer started the last scheduled scrapes.',
    });
  } else {
    const slots = missed.map((slot) => `${isoDay(slot)} ${clock(slot)}`);
    checks.push({
      key: 'scrape-timer',
      state: 'firing',
      title: 'The Supabase timer did not start a scheduled scrape',
      body: [
        `The prod pg_cron timer should start the scraper at ${TIMER_SLOTS_UTC.join(' and ')} UTC. No run started near ${slots.join(' or ')}.`,
        '',
        'The GitHub schedule may still cover it, but it often runs hours late.',
        ...(cronDetail.length > 0
          ? ['', 'From prod:', '', ...cronDetail.map((line) => `- ${line}`)]
          : []),
        '',
        `Runs: ${runsUrl}`,
        '',
        'What to do: check `cron.job_run_details` and `net._http_response` on prod, and whether the `scraper_dispatch_token` in Vault expired (runbook: Scheduled scrapes).',
      ].join('\n'),
      notes: missed.map((slot) => ({
        id: `slot-${slot
          .toISOString()
          .slice(0, 16)
          .replace(/[^0-9]/g, '')}`,
        text: `The timer did not start the scrape at ${isoDay(slot)} ${clock(slot)} either.`,
      })),
    });
  }
  return checks;
};

export const readScraperRuns = (): SourceResult<WorkflowRun[]> => {
  const result = tryGh<{ workflow_runs: WorkflowRun[] }>(
    'actions/workflows/scraper.yml/runs?per_page=40&branch=main',
  );
  if (!result.ok) return { status: 'failed', detail: result.error.message };
  return { status: 'ready', value: result.data.workflow_runs };
};

export const readCronDetail = async (): Promise<string[]> => {
  if (!env('SUPABASE_ACCESS_TOKEN')) return [];
  const rows = await supabaseSql(
    "select j.jobname, d.status, left(coalesce(d.return_message, ''), 120) as message, d.start_time from cron.job_run_details d join cron.job j on j.jobid = d.jobid where j.jobname like 'scheduled-scrape%' and d.start_time > now() - interval '1 day' order by d.start_time desc limit 4",
  );
  const responses = await supabaseSql(
    "select status_code, left(coalesce(error_msg, ''), 120) as error, created from net._http_response where created > now() - interval '1 day' and (status_code is null or status_code >= 300) order by created desc limit 4",
  );
  const lines: string[] = [];
  if (rows.status === 'ready') {
    for (const row of rows.value) {
      lines.push(`cron ${row.jobname} at ${row.start_time}: ${row.status} ${row.message}`.trim());
    }
  }
  if (responses.status === 'ready') {
    for (const row of responses.value) {
      lines.push(
        `HTTP call at ${row.created} answered ${row.status_code ?? 'nothing'} ${row.error}`.trim(),
      );
    }
  }
  return lines;
};

export interface FunctionStats {
  name: string;
  calls: number;
  serverErrors: number;
  errorLogs: number;
}

export const edgeCheck = (stats: FunctionStats[], today: string): Check => {
  const bad = stats.filter(
    (fn) =>
      (fn.serverErrors >= EDGE_5XX_MIN &&
        fn.serverErrors / Math.max(fn.calls, 1) >= EDGE_5XX_RATE) ||
      fn.errorLogs >= EDGE_ERROR_LOGS_MIN,
  );
  if (bad.length === 0) {
    return {
      key: 'edge-functions',
      state: 'clear',
      summary: 'Edge functions answered without errors for a day.',
    };
  }
  const lines = bad.map(
    (fn) =>
      `- \`${fn.name}\`: ${fn.serverErrors} of ${fn.calls} calls failed with a 5xx, ${fn.errorLogs} errors logged`,
  );
  return {
    key: 'edge-functions',
    state: 'firing',
    title: `Edge function errors: ${bad.map((fn) => fn.name).join(', ')}`,
    body: [
      'In the last 24 hours on prod:',
      '',
      ...lines,
      '',
      `What to do: open the function's Logs and Invocations tabs (${FUNCTIONS_URL}) and look at the failing requests.`,
    ].join('\n'),
    notes: [
      {
        id: `day-${today}`,
        text: ['Still failing in the last 24 hours:', '', ...lines].join('\n'),
      },
    ],
  };
};

const logsQuery = async (
  sql: string,
  now: Date,
): Promise<SourceResult<Record<string, unknown>[]>> => {
  const query = new URLSearchParams({
    sql,
    iso_timestamp_start: new Date(now.getTime() - DAY_MS + 60 * 1000).toISOString(),
    iso_timestamp_end: now.toISOString(),
  });
  const result = await fetchJson(
    `https://api.supabase.com/v1/projects/${PROD_REF}/analytics/endpoints/logs.all?${query}`,
    { headers: supabaseHeaders() },
  );
  if (!result.ok) return { status: 'failed', detail: result.detail };
  const data = result.data as { result?: Record<string, unknown>[]; error?: unknown } | null;
  if (data?.error) return { status: 'failed', detail: JSON.stringify(data.error).slice(0, 300) };
  return { status: 'ready', value: data?.result ?? [] };
};

const EDGE_STATUS_SQL = `select regexp_extract(req.path, r'^/functions/v1/([^/?]+)') as name, count(*) as calls, countif(res.status_code >= 500) as server_errors
from edge_logs cross join unnest(metadata) as m cross join unnest(m.request) as req cross join unnest(m.response) as res
where starts_with(req.path, '/functions/v1/')
group by name`;

const FUNCTION_ERRORS_SQL = `select m.function_id as function_id, count(*) as errors
from function_logs cross join unnest(metadata) as m
where m.level = 'error'
group by function_id`;

export const readFunctionStats = async (now: Date): Promise<SourceResult<FunctionStats[]>> => {
  if (!env('SUPABASE_ACCESS_TOKEN'))
    return { status: 'not_configured', missing: ['SUPABASE_ACCESS_TOKEN'] };
  const statuses = await logsQuery(EDGE_STATUS_SQL, now);
  if (statuses.status !== 'ready') return statuses;
  const stats = new Map<string, FunctionStats>();
  for (const row of statuses.value) {
    const name = String(row.name ?? '');
    if (!name) continue;
    stats.set(name, {
      name,
      calls: Number(row.calls ?? 0),
      serverErrors: Number(row.server_errors ?? 0),
      errorLogs: 0,
    });
  }
  const errors = await logsQuery(FUNCTION_ERRORS_SQL, now);
  const functions = await fetchJson(`https://api.supabase.com/v1/projects/${PROD_REF}/functions`, {
    headers: supabaseHeaders(),
  });
  if (errors.status === 'ready' && functions.ok && Array.isArray(functions.data)) {
    const slugs = new Map(
      (functions.data as { id?: string; slug?: string }[]).map((fn) => [
        fn.id ?? '',
        fn.slug ?? '',
      ]),
    );
    for (const row of errors.value) {
      const slug = slugs.get(String(row.function_id ?? ''));
      if (!slug) continue;
      const current = stats.get(slug) ?? { name: slug, calls: 0, serverErrors: 0, errorLogs: 0 };
      current.errorLogs += Number(row.errors ?? 0);
      stats.set(slug, current);
    }
  }
  return { status: 'ready', value: [...stats.values()] };
};

export interface AlertRun {
  id: number;
  ran_at: string;
  devices: number;
  accepted: number;
  rejected: number;
  failed_batches: number;
  errors: string[];
}

export const pushCheck = (runs: AlertRun[]): Check => {
  const bad = runs.filter((run) => run.failed_batches > 0 || run.errors.length > 0);
  if (bad.length === 0) {
    return {
      key: 'push-failures',
      state: 'clear',
      summary: 'Favorite alerts went out without errors.',
    };
  }
  const describe = (run: AlertRun) =>
    `- ${run.ran_at.slice(0, 16).replace('T', ' ')} UTC: ${run.accepted} of ${run.devices} phones accepted, ${run.failed_batches} batches failed${run.errors.length > 0 ? `. Errors: ${run.errors.slice(0, 3).join('; ')}` : ''}`;
  return {
    key: 'push-failures',
    state: 'firing',
    title: 'Favorite alerts failed to reach some phones',
    body: [
      'Expo did not accept every favorite alert in the last day:',
      '',
      ...bad.map(describe),
      '',
      'What to do: check the favorite-alerts function logs and the Expo push status page. Runs are in the `favorite_alert_runs` table and on the dashboard status page.',
    ].join('\n'),
    notes: bad.map((run) => ({
      id: `run-${run.id}`,
      text: `Another run had errors:\n\n${describe(run)}`,
    })),
  };
};

export const readAlertRuns = async (now: Date): Promise<SourceResult<AlertRun[]>> => {
  const url = env('SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_KEY');
  const absent = [!url && 'SUPABASE_URL', !key && 'SUPABASE_SERVICE_KEY'].filter(
    (name): name is string => typeof name === 'string',
  );
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const query = new URLSearchParams({
    select: 'id,ran_at,devices,accepted,rejected,failed_batches,errors',
    ran_at: `gte.${since}`,
    order: 'ran_at.desc',
  });
  const result = await fetchJson(`${url}/rest/v1/favorite_alert_runs?${query}`, {
    headers: { apikey: key ?? '', Authorization: `Bearer ${key ?? ''}` },
  });
  if (!result.ok) return { status: 'failed', detail: result.detail };
  return { status: 'ready', value: (Array.isArray(result.data) ? result.data : []) as AlertRun[] };
};
