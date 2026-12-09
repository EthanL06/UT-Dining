import type { DailyValue, Metric, SourceResult } from './alert-rules.ts';
import { env, PROD_REF } from './github.ts';
import { asArray, asNumber, asRecord, failed, fetchJson, isoDay, missing } from './ops-fetch.ts';

const API = `https://api.supabase.com/v1/projects/${PROD_REF}`;
const USAGE_URL = `https://supabase.com/dashboard/project/${PROD_REF}/settings/billing/usage`;
const DATABASE_LIMIT_BYTES = 500 * 1024 ** 2;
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
  const result = await fetchJson(`${API}/analytics/endpoints/logs?${query}`, {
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
