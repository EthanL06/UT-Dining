import type { Check, DailyValue, Metric, SourceResult } from './alert-rules.ts';
import { formatAmount } from './alert-rules.ts';
import { env, PROD_REF } from './github.ts';
import { asArray, asNumber, asRecord, failed, fetchJson, isoDay, missing } from './ops-fetch.ts';

const API = `https://api.supabase.com/v1/projects/${PROD_REF}`;
const USAGE_URL = `https://supabase.com/dashboard/project/${PROD_REF}/settings/billing/usage`;
const LOGS_URL = `https://supabase.com/dashboard/project/${PROD_REF}/logs/explorer`;
const DATABASE_LIMIT_BYTES = 500 * 1024 ** 2;
export const EGRESS_LIMIT_BYTES = 5 * 1024 ** 3;
const CYCLE_DAYS = 30;
const EGRESS_CLEAR_SHARE = 0.8;
const DAY_MS = 24 * 60 * 60 * 1000;

export const supabaseHeaders = () => ({
  Authorization: `Bearer ${env('SUPABASE_ACCESS_TOKEN') ?? ''}`,
  Accept: 'application/json',
  'Content-Type': 'application/json',
});

export const supabaseSql = async (
  query: string,
): Promise<SourceResult<Record<string, unknown>[]>> => {
  const result = await fetchJson(`${API}/database/query/read-only`, {
    method: 'POST',
    headers: supabaseHeaders(),
    body: JSON.stringify({ query }),
  });
  if (!result.ok) return failed(result.detail);
  return { status: 'ready', value: asArray(result.data).map(asRecord) };
};

export const supabaseLogs = async (
  sql: string,
  now: Date,
): Promise<SourceResult<Record<string, unknown>[]>> => {
  const query = new URLSearchParams({
    sql,
    iso_timestamp_start: new Date(now.getTime() - DAY_MS + 60 * 1000).toISOString(),
    iso_timestamp_end: now.toISOString(),
  });
  const result = await fetchJson(`${API}/analytics/endpoints/logs.all?${query}`, {
    headers: supabaseHeaders(),
  });
  if (!result.ok) return failed(result.detail);
  const data = asRecord(result.data);
  if (data.error) return failed(JSON.stringify(data.error).slice(0, 300));
  return { status: 'ready', value: asArray(data.result).map(asRecord) };
};

export const apiRequestsByDay = (rows: unknown[]): DailyValue[] => {
  const byDay = new Map<string, number>();
  for (const row of rows) {
    const record = asRecord(row);
    if (typeof record.timestamp !== 'string') continue;
    const total = [
      'total_rest_requests',
      'total_auth_requests',
      'total_storage_requests',
      'total_realtime_requests',
    ]
      .map((field) => asNumber(record[field]) ?? 0)
      .reduce((sum, value) => sum + value, 0);
    const day = record.timestamp.slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + total);
  }
  return [...byDay]
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

const DATABASE_ADVICE =
  'Check the biggest tables and the menu retention days (runbook: Database size and menu retention). Past 100% the database goes read-only.';

export const readSupabase = async (now: Date): Promise<SourceResult<Metric[]>> => {
  const absent = missing(['SUPABASE_ACCESS_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const metrics: Metric[] = [];
  const problems: string[] = [];
  const size = await supabaseSql("select pg_database_size('postgres') as bytes");
  const bytes = size.status === 'ready' ? asNumber(size.value[0]?.bytes) : null;
  if (bytes !== null) {
    metrics.push({
      key: 'supabase-db-size',
      service: 'Supabase',
      name: 'database size',
      used: bytes,
      limit: DATABASE_LIMIT_BYTES,
      unit: 'bytes',
      period: 'allowed',
      link: USAGE_URL,
      advice: DATABASE_ADVICE,
    });
  } else if (size.status === 'failed') {
    problems.push(`database size: ${size.detail}`);
  }
  const counts = await fetchJson(`${API}/analytics/endpoints/usage.api-counts?interval=7day`, {
    headers: supabaseHeaders(),
  });
  if (counts.ok) {
    const daily = apiRequestsByDay(asArray(asRecord(counts.data).result));
    const today = isoDay(now);
    metrics.push({
      key: 'supabase-requests',
      service: 'Supabase',
      name: 'API requests',
      used: daily.find((day) => day.date === today)?.value ?? 0,
      limit: Number.POSITIVE_INFINITY,
      unit: 'count',
      period: 'today so far (UTC)',
      daily,
      link: USAGE_URL,
      advice:
        'More requests means more egress. Find the path that grew in Logs Explorer (edge_logs grouped by request path) and check whether an app release changed how often it syncs.',
    });
  } else {
    problems.push(`API request counts: ${counts.detail}`);
  }
  if (metrics.length === 0) return failed(problems.join('; '));
  return { status: 'ready', value: metrics };
};

const EGRESS_SQL = `select count(*) as requests, countif(h.content_length is null) as unknown, sum(safe_cast(h.content_length as int64)) as bytes
from edge_logs cross join unnest(metadata) as m cross join unnest(m.response) as res cross join unnest(res.headers) as h`;

export interface EgressDay {
  requests: number;
  bytes: number;
  unknown: number;
}

export const estimateDayBytes = (day: EgressDay) => {
  const known = day.requests - day.unknown;
  return known > 0 ? (day.bytes * day.requests) / known : day.bytes;
};

export const egressCheck = (day: EgressDay, today: string, open: boolean): Check => {
  const estimate = estimateDayBytes(day);
  const projected = estimate * CYCLE_DAYS;
  const share = projected / EGRESS_LIMIT_BYTES;
  const percent = Math.round(share * 100);
  const detail = `About ${formatAmount(estimate, 'bytes')} left Supabase in the last 24 hours (${day.requests.toLocaleString('en-US')} requests). At that rate a ${CYCLE_DAYS}-day cycle uses ${formatAmount(projected, 'bytes')}, ${percent}% of the free plan's 5 GB.`;
  if (share >= 1) {
    return {
      key: 'supabase-egress-rate',
      state: 'firing',
      title: `Supabase egress is on pace for ${percent}% of the free plan`,
      body: [
        detail,
        '',
        `This is estimated from the API logs, which only keep a day on the free plan. The exact cycle total is on the usage page: ${USAGE_URL}`,
        day.unknown > 0
          ? `${day.unknown.toLocaleString('en-US')} responses had no size, so the estimate scales up from the rest.`
          : '',
        '',
        `What to do: find the request path that downloads the most in Logs Explorer (${LOGS_URL}), edge_logs grouped by request path. Past 100% of the cycle, Supabase can restrict the project.`,
      ]
        .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
        .join('\n'),
      notes: [{ id: `pace-${today.slice(0, 7)}`, text: detail }],
    };
  }
  if (share < EGRESS_CLEAR_SHARE || !open) {
    return { key: 'supabase-egress-rate', state: 'clear', summary: detail };
  }
  return { key: 'supabase-egress-rate', state: 'hold', summary: detail };
};

export const readEgress = async (now: Date): Promise<SourceResult<EgressDay>> => {
  const absent = missing(['SUPABASE_ACCESS_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const rows = await supabaseLogs(EGRESS_SQL, now);
  if (rows.status !== 'ready') return rows;
  const row = rows.value[0] ?? {};
  return {
    status: 'ready',
    value: {
      requests: asNumber(row.requests) ?? 0,
      unknown: asNumber(row.unknown) ?? 0,
      bytes: asNumber(row.bytes) ?? 0,
    },
  };
};
