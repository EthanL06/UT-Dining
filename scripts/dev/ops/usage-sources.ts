import { spawnSync } from 'node:child_process';
import type { Metric, SourceResult } from './alert-rules.ts';
import { env } from './github.ts';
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

const POSTHOG_HOST = env('POSTHOG_HOST') ?? 'https://us.posthog.com';
const POSTHOG_PROJECT = env('POSTHOG_PROJECT_ID') ?? '193923';
const POSTHOG_FREE_EVENTS = 1_000_000;
const POSTHOG_RESET_DAY = Number(env('POSTHOG_RESET_DAY') ?? '5');
const POSTHOG_RESET_HHMM = env('POSTHOG_RESET_TIME') ?? '23:14';
const EXPO_ACCOUNT = env('EXPO_ACCOUNT') ?? 'ethanl06';
const DAY_MS = 24 * 60 * 60 * 1000;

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
        daily: daily?.filter((day) => day.date >= isoDay(start)),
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
