import type { InsightsDay, InsightsSummary, UserCounts, VersionUsers } from './expo-insights.ts';
import { type HogQuery, num } from './traffic.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const APP_NAMESPACE = 'com.ethanl06.ut-dining';
const VERSION = /^\d+(\.\d+)*$/;
const STORE_APP = `properties.$app_namespace = '${APP_NAMESPACE}' and timestamp >= toDateTime({start}, 'UTC') and timestamp < toDateTime({end}, 'UTC')`;

const hogTime = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

export const appUsersQueries = (now: number): { versions: HogQuery; daily: HogQuery } => {
  const values = {
    start: hogTime(Math.floor(now / DAY_MS) * DAY_MS - 30 * DAY_MS),
    end: hogTime(now),
    day: hogTime(now - DAY_MS),
    week: hogTime(now - 7 * DAY_MS),
    month: hogTime(now - 30 * DAY_MS),
  };
  return {
    versions: {
      query: `select properties.$app_version as version, uniqIf(person_id, timestamp >= toDateTime({day}, 'UTC')), uniqIf(person_id, timestamp >= toDateTime({week}, 'UTC')), uniqIf(person_id, timestamp >= toDateTime({month}, 'UTC')) from events where ${STORE_APP} and isNotNull(version) group by version limit 100`,
      values,
    },
    daily: {
      query: `select toString(toDate(timestamp)) as day, properties.$app_version as version, uniq(person_id) from events where ${STORE_APP} and timestamp < toDateTime(toDate(toDateTime({end}, 'UTC'))) and isNotNull(version) group by day, version order by day limit 5000`,
      values,
    },
  };
};

const newer = (a: string, b: string) =>
  a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }) > 0;

const add = (a: UserCounts, b: UserCounts): UserCounts => ({
  day: a.day + b.day,
  week: a.week + b.week,
  month: a.month + b.month,
});

export const withPostHogVersions = (
  summary: InsightsSummary,
  versionRows: unknown[][],
  dailyRows: unknown[][],
): InsightsSummary => {
  const newestOnExpo = summary.versions
    .map((row) => row.version)
    .sort((a, b) => (newer(a, b) ? -1 : 1))[0];
  const isNew = (version: unknown): version is string =>
    typeof version === 'string' &&
    VERSION.test(version) &&
    (newestOnExpo === undefined || newer(version, newestOnExpo));

  const added: VersionUsers[] = versionRows
    .filter((row) => isNew(row[0]))
    .map((row) => ({
      version: String(row[0]),
      day: num(row[1]),
      week: num(row[2]),
      month: num(row[3]),
    }))
    .filter((row) => row.month > 0);
  if (added.length === 0) return summary;

  const days = new Map(summary.daily.map((day) => [day.date, day.users]));
  for (const [date, version, users] of dailyRows) {
    if (typeof date !== 'string' || !isNew(version)) continue;
    days.set(date, (days.get(date) ?? 0) + num(users));
  }
  const daily: InsightsDay[] = [...days.entries()]
    .map(([date, users]) => ({ date, users }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    ...summary,
    users: added.reduce<UserCounts>((sum, row) => add(sum, row), summary.users),
    versions: [...added, ...summary.versions].sort((a, b) =>
      newer(a.version, b.version) ? -1 : 1,
    ),
    daily,
  };
};
