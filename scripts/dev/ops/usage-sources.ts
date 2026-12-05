import { spawnSync } from 'node:child_process';
import type { DailyValue, Metric, SourceResult } from './alert-rules.ts';
import { env, PROD_REF } from './github.ts';
import {
  asArray,
  asNumber,
  asRecord,
  failed,
  fetchJson,
  isoDay,
  missing,
  shortBody,
} from './ops-fetch.ts';

export const SUPABASE_ORG = env('SUPABASE_ORG') ?? 'twbithzvxubaynqvawsi';
const SUPABASE_USAGE_URL = `https://supabase.com/dashboard/org/${SUPABASE_ORG}/usage?projectRef=${PROD_REF}`;
const POSTHOG_HOST = env('POSTHOG_HOST') ?? 'https://us.posthog.com';
const POSTHOG_PROJECT = env('POSTHOG_PROJECT_ID') ?? '193923';
const POSTHOG_FREE_EVENTS = 1_000_000;
const POSTHOG_RESET_DAY = Number(env('POSTHOG_RESET_DAY') ?? '5');
const POSTHOG_RESET_HHMM = env('POSTHOG_RESET_TIME') ?? '23:14';
const EXPO_ACCOUNT = env('EXPO_ACCOUNT') ?? 'ethanl06';
const DAY_MS = 24 * 60 * 60 * 1000;

export const supabaseHeaders = () => ({
  Authorization: `Bearer ${env('SUPABASE_ACCESS_TOKEN') ?? ''}`,
  Accept: 'application/json',
  'Content-Type': 'application/json',
});

export const supabaseSql = async (
  query: string,
): Promise<SourceResult<Record<string, unknown>[]>> => {
  const result = await fetchJson(
    `https://api.supabase.com/v1/projects/${PROD_REF}/database/query/read-only`,
    { method: 'POST', headers: supabaseHeaders(), body: JSON.stringify({ query }) },
  );
  if (!result.ok) return failed(result.detail);
  return { status: 'ready', value: asArray(result.data).map(asRecord) };
};

interface SupabaseMetricSpec {
  key: string;
  metric: string;
  name: string;
  unit: Metric['unit'];
  freeUnits: number;
  advice: string;
}

const SUPABASE_METRICS: SupabaseMetricSpec[] = [
  {
    key: 'supabase-egress',
    metric: 'EGRESS',
    name: 'egress',
    unit: 'gb',
    freeUnits: 5,
    advice:
      'Find what is downloading more than usual in Logs Explorer (edge_logs by request path). Past 100%, Supabase can restrict the project.',
  },
  {
    key: 'supabase-cached-egress',
    metric: 'CACHED_EGRESS',
    name: 'cached egress',
    unit: 'gb',
    freeUnits: 5,
    advice: 'Check what storage or CDN traffic grew.',
  },
  {
    key: 'supabase-db-size',
    metric: 'DATABASE_SIZE',
    name: 'database size',
    unit: 'gb',
    freeUnits: 0.5,
    advice:
      'Check the biggest tables and the menu retention days (runbook: Database size and menu retention). Past 100% the database goes read-only.',
  },
  {
    key: 'supabase-mau',
    metric: 'MONTHLY_ACTIVE_USERS',
    name: 'monthly active users',
    unit: 'count',
    freeUnits: 50_000,
    advice:
      'Anonymous sign-ins count here. Check that the app is not creating a new account on every launch.',
  },
  {
    key: 'supabase-functions',
    metric: 'FUNCTION_INVOCATIONS',
    name: 'edge function calls',
    unit: 'count',
    freeUnits: 500_000,
    advice: 'Find which function is called most in the Edge Functions page and why.',
  },
];

const readSupabaseCycle = async () => {
  const result = await fetchJson(
    `https://api.supabase.com/platform/organizations/${SUPABASE_ORG}/billing/subscription`,
    { headers: supabaseHeaders() },
  );
  if (!result.ok) return null;
  const data = asRecord(result.data);
  const start = asNumber(data.current_period_start);
  const end = asNumber(data.current_period_end);
  if (start === null || end === null) return null;
  return { start: new Date(start * 1000), end: new Date(end * 1000) };
};

const readSupabaseDaily = async (start: Date, end: Date) => {
  const query = new URLSearchParams({
    project_ref: PROD_REF,
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const result = await fetchJson(
    `https://api.supabase.com/platform/organizations/${SUPABASE_ORG}/usage/daily?${query}`,
    { headers: supabaseHeaders() },
  );
  const byMetric = new Map<string, DailyValue[]>();
  if (!result.ok) return byMetric;
  for (const row of asArray(asRecord(result.data).usages)) {
    const record = asRecord(row);
    const metric = typeof record.metric === 'string' ? record.metric : null;
    const date = typeof record.date === 'string' ? record.date.slice(0, 10) : null;
    const value = asNumber(record.usage_original ?? record.usage);
    if (!metric || !date || value === null) continue;
    const list = byMetric.get(metric) ?? [];
    list.push({ date, value });
    byMetric.set(metric, list);
  }
  return byMetric;
};

const toGb = (metric: string, value: number) =>
  metric.endsWith('EGRESS') && value > 1_000_000 ? value / 1024 ** 3 : value;

export const readSupabase = async (now: Date): Promise<SourceResult<Metric[]>> => {
  const absent = missing(['SUPABASE_ACCESS_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const query = new URLSearchParams({ project_ref: PROD_REF });
  const usage = await fetchJson(
    `https://api.supabase.com/platform/organizations/${SUPABASE_ORG}/usage?${query}`,
    { headers: supabaseHeaders() },
  );
  const cycle = await readSupabaseCycle();
  const metrics: Metric[] = [];
  if (usage.ok) {
    const rows = asArray(asRecord(usage.data).usages).map(asRecord);
    const daily = await readSupabaseDaily(new Date(now.getTime() - 9 * DAY_MS), now);
    for (const spec of SUPABASE_METRICS) {
      const row = rows.find((candidate) => candidate.metric === spec.metric);
      const used = asNumber(row?.usage);
      if (!row || used === null) continue;
      const limit = asNumber(row.pricing_free_units) || spec.freeUnits;
      const days = daily.get(spec.metric)?.map((day) => ({
        date: day.date,
        value: toGb(spec.metric, day.value),
      }));
      metrics.push({
        key: spec.key,
        service: 'Supabase',
        name: spec.name,
        used,
        limit,
        unit: spec.unit,
        period: spec.metric === 'DATABASE_SIZE' ? 'allowed' : 'this billing cycle',
        periodStart: cycle ? isoDay(cycle.start) : undefined,
        resetsAt: spec.metric === 'DATABASE_SIZE' || !cycle ? undefined : cycle.end.toISOString(),
        daily: spec.metric === 'DATABASE_SIZE' ? undefined : days,
        link: SUPABASE_USAGE_URL,
        advice: spec.advice,
      });
    }
  }
  if (!metrics.some((metric) => metric.key === 'supabase-db-size')) {
    const size = await supabaseSql("select pg_database_size('postgres') as bytes");
    const bytes = size.status === 'ready' ? asNumber(size.value[0]?.bytes) : null;
    if (bytes !== null) {
      metrics.push({
        key: 'supabase-db-size',
        service: 'Supabase',
        name: 'database size',
        used: bytes,
        limit: 500 * 1024 ** 2,
        unit: 'bytes',
        period: 'allowed',
        link: SUPABASE_USAGE_URL,
        advice: SUPABASE_METRICS[2]?.advice ?? '',
      });
    }
  }
  if (!usage.ok) {
    return metrics.length > 0
      ? { status: 'ready', value: metrics }
      : failed(`usage API ${usage.detail}`);
  }
  return { status: 'ready', value: metrics };
};

export const posthogPeriodStart = (now: Date) => {
  const [hours = 0, minutes = 0] = POSTHOG_RESET_HHMM.split(':').map(Number);
  const candidate = (year: number, month: number) =>
    new Date(Date.UTC(year, month, POSTHOG_RESET_DAY, hours, minutes));
  const thisMonth = candidate(now.getUTCFullYear(), now.getUTCMonth());
  if (thisMonth <= now) return thisMonth;
  return candidate(now.getUTCFullYear(), now.getUTCMonth() - 1);
};

const nextMonth = (date: Date) =>
  new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
    ),
  );

export const posthogQuery = async (query: string): Promise<SourceResult<unknown[][]>> => {
  const result = await fetchJson(`${POSTHOG_HOST}/api/projects/${POSTHOG_PROJECT}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env('POSTHOG_PERSONAL_API_KEY') ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!result.ok) return failed(result.detail);
  return { status: 'ready', value: asArray(asRecord(result.data).results).map(asArray) };
};

const hogTime = (date: Date) => date.toISOString().slice(0, 19).replace('T', ' ');

export const readPosthog = async (now: Date): Promise<SourceResult<Metric[]>> => {
  const absent = missing(['POSTHOG_PERSONAL_API_KEY']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const start = posthogPeriodStart(now);
  const total = await posthogQuery(
    `select count() from events where timestamp >= toDateTime('${hogTime(start)}')`,
  );
  if (total.status !== 'ready') return total;
  const used = asNumber(total.value[0]?.[0]);
  if (used === null) return failed('PostHog answered without a count');
  const since = new Date(now.getTime() - 9 * DAY_MS);
  const days = await posthogQuery(
    `select toString(toDate(timestamp)) as day, count() from events where timestamp >= toDateTime('${hogTime(since)}') group by day order by day`,
  );
  const daily =
    days.status === 'ready'
      ? days.value.flatMap((row) => {
          const value = asNumber(row[1]);
          return typeof row[0] === 'string' && value !== null ? [{ date: row[0], value }] : [];
        })
      : undefined;
  return {
    status: 'ready',
    value: [
      {
        key: 'posthog-events',
        service: 'PostHog',
        name: 'events',
        used,
        limit: POSTHOG_FREE_EVENTS,
        unit: 'count',
        period: 'this billing period',
        periodStart: isoDay(start),
        resetsAt: nextMonth(start).toISOString(),
        daily,
        link: `${POSTHOG_HOST}/project/${POSTHOG_PROJECT}/settings/billing`,
        advice:
          'Find the event that grew in PostHog (Activity, grouped by event). Past 100% PostHog drops new events until the period resets.',
      },
    ],
  };
};

interface EasPlan {
  used?: number;
  limit?: number;
}

interface EasUsage {
  account?: { billingPeriod?: { start?: string; end?: string } };
  builds?: { ios?: { plan?: EasPlan } };
  updates?: {
    uniqueUpdaters?: { plan?: EasPlan; overage?: { count?: number } };
    overageCostCents?: number;
  };
}

export const readEasUsage = (): SourceResult<EasUsage> => {
  const run = spawnSync(
    'npx',
    ['-y', 'eas-cli@latest', 'account:usage', EXPO_ACCOUNT, '--json', '--non-interactive'],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 5 * 60 * 1000 },
  );
  if (run.error) return failed(run.error.message);
  if (run.status !== 0) return failed(shortBody(run.stderr || run.stdout) || `exit ${run.status}`);
  try {
    return { status: 'ready', value: JSON.parse(run.stdout) as EasUsage };
  } catch {
    return failed('eas account:usage did not print JSON');
  }
};

export const easMetrics = (usage: EasUsage): Metric[] => {
  const period = usage.account?.billingPeriod;
  const link = `https://expo.dev/accounts/${EXPO_ACCOUNT}/settings/usage`;
  const metrics: Metric[] = [];
  const builds = usage.builds?.ios?.plan;
  if (typeof builds?.used === 'number' && typeof builds.limit === 'number') {
    metrics.push({
      key: 'eas-ios-builds',
      service: 'EAS',
      name: 'iOS builds',
      used: builds.used,
      limit: builds.limit,
      unit: 'count',
      period: 'this month',
      periodStart: period?.start?.slice(0, 10),
      resetsAt: period?.end,
      link,
      advice: 'Only build when native code changes; JavaScript changes ship as an update.',
    });
  }
  const updaters = usage.updates?.uniqueUpdaters;
  if (typeof updaters?.plan?.used === 'number' && typeof updaters.plan.limit === 'number') {
    const over = updaters.overage?.count ?? 0;
    const cents = usage.updates?.overageCostCents ?? 0;
    metrics.push({
      key: 'eas-update-users',
      service: 'EAS',
      name: 'update users',
      used: updaters.plan.used + over,
      limit: updaters.plan.limit,
      unit: 'count',
      period: 'this month',
      periodStart: period?.start?.slice(0, 10),
      resetsAt: period?.end,
      link,
      advice:
        'Past the limit, phones stop getting updates until the month resets, so urgent fixes go through the App Store.',
      extra:
        cents > 0
          ? [
              `Expo lists ${over.toLocaleString('en-US')} users over the plan and an estimated $${(cents / 100).toFixed(2)} overage.`,
            ]
          : undefined,
    });
  }
  return metrics;
};

export const readEas = (): SourceResult<Metric[]> => {
  const absent = missing(['EXPO_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const usage = readEasUsage();
  if (usage.status !== 'ready') return usage;
  const metrics = easMetrics(usage.value);
  return metrics.length > 0
    ? { status: 'ready', value: metrics }
    : failed('no build or update numbers');
};
