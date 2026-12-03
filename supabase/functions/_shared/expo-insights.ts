const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_VERSIONS = 4;
const MAX_UPDATES = 3;

const SPANS = ['day', 'week', 'month'] as const;
type Span = (typeof SPANS)[number];
const SPAN_DAYS: Record<Span, number> = { day: 1, week: 7, month: 30 };

const spanFields = (field: string, indent: string) =>
  SPANS.map((span) => `${span}: ${field.replace('$span', `$${span}`)}`).join(`\n${indent}`);

export const STORE_BUILDS_QUERY = `query AdminStoreBuilds($appId: String!) {
  app {
    byId(appId: $appId) {
      builds(offset: 0, limit: 30, status: FINISHED, filter: { distribution: STORE }) {
        runtimeVersion
      }
    }
  }
}`;

export const RUNTIME_QUERY = `query AdminRuntimeInsights($appId: String!, $channel: String!, $runtime: String!, $day: InsightsTimespan!, $week: InsightsTimespan!, $month: InsightsTimespan!) {
  app {
    byId(appId: $appId) {
      updateChannelByName(name: $channel) {
        runtimeInsights {
          ${spanFields('embeddedUpdateTotalUniqueUsers(runtimeVersion: $runtime, timespan: $span)', '          ')}
          series: uniqueUsersOverTime(runtimeVersion: $runtime, timespan: $month) { data { labels datasets { label data } } }
          updates: mostPopularUpdates(runtimeVersion: $runtime, timespan: $month) {
            group
            message
            createdAt
            insights {
              ${spanFields('totalUniqueUsers(timespan: $span)', '              ')}
            }
          }
        }
      }
    }
  }
}`;

export const LAUNCHES_QUERY = `query AdminLaunchInsights($appId: String!, $day: InsightsTimespan!, $week: InsightsTimespan!, $month: InsightsTimespan!) {
  app {
    byId(appId: $appId) {
      insights {
        hasEventsFromExpoInsightsClientModule
        ${spanFields('totalUniqueUsers(timespan: $span)', '        ')}
        platforms: uniqueUsersByPlatformOverTime(timespan: $month) { data { labels datasets { label data } } }
      }
    }
  }
}`;

export const insightsVariables = (
  appId: string,
  now: number,
  extra: Record<string, string> = {},
): Record<string, unknown> => ({
  appId,
  ...extra,
  ...Object.fromEntries(
    SPANS.map((span) => [
      span,
      {
        start: new Date(now - SPAN_DAYS[span] * DAY_MS).toISOString(),
        end: new Date(now).toISOString(),
      },
    ]),
  ),
});

export interface UserCounts {
  day: number;
  week: number;
  month: number;
}

export interface VersionUsers extends UserCounts {
  version: string;
}

export interface UpdateUsers extends UserCounts {
  group: string;
  version: string;
  message: string;
  createdAt: string;
}

export interface InsightsShare {
  label: string;
  users: number;
}

export interface InsightsDay {
  date: string;
  users: number;
}

export type LaunchInsights =
  | { status: 'waiting' }
  | ({ status: 'ready'; platforms: InsightsShare[] } & UserCounts);

export interface InsightsSummary {
  status: 'ready';
  checkedAt: string;
  users: UserCounts;
  versions: VersionUsers[];
  updates: UpdateUsers[];
  daily: InsightsDay[];
  launches: LaunchInsights;
}

export interface RuntimeResponse {
  version: string;
  body: unknown;
}

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const at = (value: unknown, ...path: string[]): unknown => {
  let current = value;
  for (const key of path) {
    if (!isRecord(current)) return undefined;
    current = current[key];
  }
  return current;
};

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

const counts = (value: unknown): UserCounts => ({
  day: count(at(value, 'day')),
  week: count(at(value, 'week')),
  month: count(at(value, 'month')),
});

const addCounts = (a: UserCounts, b: UserCounts): UserCounts => ({
  day: a.day + b.day,
  week: a.week + b.week,
  month: a.month + b.month,
});

const ZERO: UserCounts = { day: 0, week: 0, month: 0 };

const newestFirst = (a: string, b: string) =>
  b.localeCompare(a, 'en', { numeric: true, sensitivity: 'base' });

export const storeRuntimes = (body: unknown): string[] => {
  const builds = at(body, 'data', 'app', 'byId', 'builds');
  if (!Array.isArray(builds)) return [];
  const runtimes = new Set<string>();
  for (const build of builds) {
    const runtime = at(build, 'runtimeVersion');
    if (typeof runtime === 'string' && runtime) runtimes.add(runtime);
  }
  return [...runtimes].sort(newestFirst).slice(0, MAX_VERSIONS);
};

interface Series {
  labels: string[];
  datasets: { label: string; data: number[] }[];
}

const toSeries = (chart: unknown): Series => {
  const labels = at(chart, 'data', 'labels');
  const datasets = at(chart, 'data', 'datasets');
  return {
    labels: Array.isArray(labels)
      ? labels.filter((label): label is string => typeof label === 'string')
      : [],
    datasets: Array.isArray(datasets)
      ? datasets.filter(isRecord).map((dataset) => ({
          label: typeof dataset.label === 'string' && dataset.label ? dataset.label : 'Unknown',
          data: Array.isArray(dataset.data) ? dataset.data.map(count) : [],
        }))
      : [],
  };
};

export const completeDays = (labels: string[], now: number) =>
  labels
    .map((label, index) => ({ index, end: Date.parse(label) }))
    .filter((bucket) => Number.isFinite(bucket.end) && bucket.end <= now)
    .map((bucket) => ({
      index: bucket.index,
      date: new Date(bucket.end - DAY_MS).toISOString().slice(0, 10),
    }));

const seriesTotal = (series: Series, index: number) =>
  series.datasets.reduce((sum, dataset) => sum + (dataset.data[index] ?? 0), 0);

const toDaily = (seriesList: Series[], now: number): InsightsDay[] => {
  const totals = new Map<string, number>();
  for (const series of seriesList) {
    for (const day of completeDays(series.labels, now)) {
      totals.set(day.date, (totals.get(day.date) ?? 0) + seriesTotal(series, day.index));
    }
  }
  const days = [...totals.entries()]
    .map(([date, users]) => ({ date, users }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = days.findIndex((day) => day.users > 0);
  return first === -1 ? [] : days.slice(first);
};

const toLaunches = (insights: unknown, now: number): LaunchInsights => {
  if (at(insights, 'hasEventsFromExpoInsightsClientModule') !== true) return { status: 'waiting' };
  const platforms = toSeries(at(insights, 'platforms'));
  const latest = completeDays(platforms.labels, now).at(-1);
  return {
    status: 'ready',
    ...counts(insights),
    platforms: latest
      ? platforms.datasets
          .map((dataset) => ({ label: dataset.label, users: dataset.data[latest.index] ?? 0 }))
          .filter((share) => share.users > 0)
          .sort((a, b) => b.users - a.users)
      : [],
  };
};

export const toInsightsSummary = (
  runtimes: RuntimeResponse[],
  launches: unknown,
  now: number,
): InsightsSummary => {
  const versions: VersionUsers[] = [];
  const updates: UpdateUsers[] = [];
  const seriesList: Series[] = [];

  for (const { version, body } of runtimes) {
    const block = at(body, 'data', 'app', 'byId', 'updateChannelByName', 'runtimeInsights');
    let total = counts(block);
    const popular = at(block, 'updates');
    for (const update of Array.isArray(popular) ? popular : []) {
      const users = counts(at(update, 'insights'));
      total = addCounts(total, users);
      const group = at(update, 'group');
      const createdAt = at(update, 'createdAt');
      const message = at(update, 'message');
      if (typeof group !== 'string' || typeof createdAt !== 'string') continue;
      updates.push({
        group,
        version,
        createdAt,
        message: typeof message === 'string' ? (message.split('\n')[0] ?? '') : '',
        ...users,
      });
    }
    versions.push({ version, ...total });
    seriesList.push(toSeries(at(block, 'series')));
  }

  return {
    status: 'ready',
    checkedAt: new Date(now).toISOString(),
    users: versions.reduce<UserCounts>((sum, version) => addCounts(sum, version), ZERO),
    versions: versions.filter((version) => version.month > 0),
    updates: updates.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_UPDATES),
    daily: toDaily(seriesList, now),
    launches: toLaunches(at(launches, 'data', 'app', 'byId', 'insights'), now),
  };
};

export const expoErrorDetail = (body: unknown): string | null => {
  const errors = at(body, 'errors');
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const message = at(errors[0], 'message');
  return typeof message === 'string' ? message : 'Expo returned an error';
};
