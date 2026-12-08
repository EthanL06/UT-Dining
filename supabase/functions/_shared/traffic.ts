export type TrafficInterval = 'hour' | 'day' | 'week';

export type TrafficRequest =
  | { action: 'traffic'; range: 'last24h'; place: string | null }
  | {
      action: 'traffic';
      range: 'days';
      from: string;
      to: string;
      interval: TrafficInterval;
      place: string | null;
    };

const TIME_ZONE = 'America/Chicago';
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_TRAFFIC_DAYS = 366;
export const MAX_HOURLY_DAYS = 7;
export const MIN_WEEKLY_DAYS = 14;
const GAP_SHARE = 0.05;

const isDateKey = (value: unknown): value is string =>
  typeof value === 'string' &&
  DATE_KEY.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const keyToUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);
const utcToKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (key: string, days: number) => utcToKey(keyToUtc(key) + days * DAY_MS);
export const daysBetween = (from: string, to: string) =>
  Math.round((keyToUtc(to) - keyToUtc(from)) / DAY_MS);

export const intervalAllowed = (interval: TrafficInterval, spanDays: number) =>
  interval === 'hour'
    ? spanDays <= MAX_HOURLY_DAYS
    : interval === 'week'
      ? spanDays >= MIN_WEEKLY_DAYS
      : true;

export const parseTrafficRequest = (body: Record<string, unknown>): TrafficRequest | null => {
  const place =
    typeof body.place === 'string' && body.place.trim() ? body.place.trim().slice(0, 120) : null;
  if (body.range === 'last24h') return { action: 'traffic', range: 'last24h', place };
  const { from, to, interval } = body;
  if (!isDateKey(from) || !isDateKey(to)) return null;
  if (interval !== 'hour' && interval !== 'day' && interval !== 'week') return null;
  const span = daysBetween(from, to) + 1;
  if (span < 1 || span > MAX_TRAFFIC_DAYS || !intervalAllowed(interval, span)) return null;
  return { action: 'traffic', range: 'days', from, to, interval, place };
};

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'longOffset',
});

const centralParts = (ms: number) => {
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(new Date(ms)).map((part) => [part.type, part.value]),
  );
  const offset = /GMT([+-])(\d{2}):(\d{2})/.exec(parts.timeZoneName ?? '');
  const offsetMinutes = offset
    ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3]))
    : 0;
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: parts.hour ?? '00',
    offsetMinutes,
  };
};

export const centralDayKey = (ms: number) => centralParts(ms).day;
export const centralHourKey = (ms: number) => {
  const parts = centralParts(ms);
  return `${parts.day} ${parts.hour}`;
};

export const centralMidnight = (key: string) => {
  const guess = keyToUtc(key);
  const first = guess - centralParts(guess).offsetMinutes * 60_000;
  return guess - centralParts(first).offsetMinutes * 60_000;
};

export const mondayOf = (key: string) => {
  const weekday = new Date(keyToUtc(key)).getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
};

const hourKeys = (startMs: number, endMs: number) => {
  const keys: string[] = [];
  for (let ms = startMs; ms < endMs; ms += HOUR_MS) {
    const key = centralHourKey(ms);
    if (keys.at(-1) !== key) keys.push(key);
  }
  return keys;
};

const dayKeys = (from: string, to: string) =>
  Array.from({ length: daysBetween(from, to) + 1 }, (_, index) => addDays(from, index));

const weekKeys = (from: string, to: string) => [
  ...new Set(dayKeys(from, to).map((key) => mondayOf(key))),
];

export interface TrafficWindow {
  interval: TrafficInterval;
  buckets: string[];
  previousBuckets: string[];
  start: number;
  split: number;
  end: number;
  heatStart: number;
  today: string;
}

export const trafficWindow = (request: TrafficRequest, now: number): TrafficWindow => {
  const today = centralDayKey(now);
  if (request.range === 'last24h') {
    const end = Math.floor(now / HOUR_MS) * HOUR_MS + HOUR_MS;
    const split = end - 24 * HOUR_MS;
    const start = split - 24 * HOUR_MS;
    return {
      interval: 'hour',
      buckets: hourKeys(split, end),
      previousBuckets: hourKeys(start, split),
      start,
      split,
      end,
      heatStart: centralMidnight(addDays(today, -27)),
      today,
    };
  }
  const { from, to, interval } = request;
  const span = daysBetween(from, to) + 1;
  const previousFrom = addDays(from, -span);
  const previousTo = addDays(from, -1);
  const start = centralMidnight(previousFrom);
  const split = centralMidnight(from);
  const end = centralMidnight(addDays(to, 1));
  const keys = (a: string, b: string) =>
    interval === 'hour'
      ? hourKeys(centralMidnight(a), centralMidnight(addDays(b, 1)))
      : interval === 'day'
        ? dayKeys(a, b)
        : weekKeys(a, b);
  return {
    interval,
    buckets: keys(from, to),
    previousBuckets: keys(previousFrom, previousTo),
    start,
    split,
    end,
    heatStart: span < 7 ? centralMidnight(addDays(to, -27)) : split,
    today,
  };
};

const hogTime = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

const CENTRAL = `toTimeZone(timestamp, '${TIME_ZONE}')`;
const BUCKET: Record<TrafficInterval, string> = {
  hour: `formatDateTime(${CENTRAL}, '%Y-%m-%d %H')`,
  day: `toString(toDate(${CENTRAL}))`,
  week: `toString(toStartOfWeek(${CENTRAL}, 1))`,
};
const IN_WINDOW = `timestamp >= toDateTime({start}, 'UTC') and timestamp < toDateTime({end}, 'UTC')`;
const SESSIONS = `uniqIf(properties.$session_id, properties.$session_id != '')`;
const SCREEN_NAME = 'properties.$screen_name';
const ROUTE_NAME = "'^[a-z0-9_/\\\\[\\\\]()-]*$'";
const PLACE_VIEW = `event = '$screen' and properties.location is null and not startsWith(ifNull(${SCREEN_NAME}, '/'), '/') and not match(ifNull(${SCREEN_NAME}, '/'), ${ROUTE_NAME})`;
const DISH_VIEW = `event = '$screen' and properties.location is not null`;

export interface HogQuery {
  query: string;
  values: Record<string, string>;
}

const hog = (query: string, values: Record<string, string>): HogQuery => ({ query, values });

export const trafficQueries = (window: TrafficWindow, place: string | null) => {
  const all = { start: hogTime(window.start), end: hogTime(window.end) };
  const current = { start: hogTime(window.split), end: hogTime(window.end) };
  const heat = {
    start: hogTime(Math.min(window.heatStart, window.split)),
    end: hogTime(window.end),
  };
  const heatMeasure = place
    ? `countIf(event = '$screen' and properties.location is null and ${SCREEN_NAME} = {place})`
    : SESSIONS;
  return {
    days: hog(
      `select toString(toDate(${CENTRAL})) as day, count() from events where ${IN_WINDOW} group by day order by day limit 1000`,
      { start: hogTime(Math.min(window.start, window.heatStart)), end: all.end },
    ),
    series: hog(
      `select ${BUCKET[window.interval]} as bucket, uniq(distinct_id), ${SESSIONS}, countIf(${PLACE_VIEW}) from events where ${IN_WINDOW} group by bucket order by bucket limit 10000`,
      all,
    ),
    totals: hog(
      `select if(timestamp >= toDateTime({split}, 'UTC'), 1, 0) as current, uniq(distinct_id), ${SESSIONS}, countIf(${PLACE_VIEW}) from events where ${IN_WINDOW} group by current limit 10`,
      { ...all, split: hogTime(window.split) },
    ),
    heatmap: hog(
      `select toString(toDate(${CENTRAL})) as day, toHour(${CENTRAL}) as hour, ${heatMeasure} from events where ${IN_WINDOW} group by day, hour limit 10000`,
      place ? { ...heat, place } : heat,
    ),
    ranked: hog(
      `select if(${DISH_VIEW}, 'dish', 'place') as kind, ${SCREEN_NAME} as name, count() as views from events where ${IN_WINDOW} and ((${PLACE_VIEW}) or (${DISH_VIEW})) group by kind, name order by views desc limit 300`,
      current,
    ),
  };
};

export const hogRows = (body: unknown): unknown[][] | null => {
  const rows = (body as { results?: unknown })?.results;
  return Array.isArray(rows) && rows.every(Array.isArray) ? (rows as unknown[][]) : null;
};

const num = (value: unknown) => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const str = (value: unknown) => (typeof value === 'string' ? value : String(value ?? ''));

const median = (values: number[]) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export const gapDays = (rows: unknown[][], dayKeysInWindow: string[], today: string) => {
  const events = new Map(rows.map((row) => [str(row[0]), num(row[1])]));
  const full = dayKeysInWindow.filter((key) => key !== today);
  const typical = median(full.map((key) => events.get(key) ?? 0).filter((count) => count > 0));
  return new Set(full.filter((key) => (events.get(key) ?? 0) < typical * GAP_SHARE));
};

const bucketIsGap = (bucket: string, interval: TrafficInterval, gaps: Set<string>) => {
  if (interval !== 'week') return gaps.has(bucket.slice(0, 10));
  const missing = Array.from({ length: 7 }, (_, index) => addDays(bucket, index)).filter((key) =>
    gaps.has(key),
  ).length;
  return missing >= 4;
};

export interface TrafficSeries {
  current: (number | null)[];
  previous: (number | null)[];
  total: number | null;
  previousTotal: number | null;
}

const toSeries = (
  values: Map<string, number>,
  window: TrafficWindow,
  gaps: Set<string>,
  totals: [number | null, number | null],
): TrafficSeries => {
  const pick = (bucket: string) =>
    bucketIsGap(bucket, window.interval, gaps) ? null : (values.get(bucket) ?? 0);
  return {
    current: window.buckets.map(pick),
    previous: window.previousBuckets.map(pick),
    total: totals[0],
    previousTotal: totals[1],
  };
};

export interface AppTraffic {
  people: TrafficSeries;
  opens: TrafficSeries;
  views: TrafficSeries;
  heatmap: { cells: number[][]; days: number };
  places: { name: string; views: number }[];
  dishes: { name: string; views: number }[];
  gaps: string[];
}

export const RANKED_LIMIT = 8;

export const toAppTraffic = (
  window: TrafficWindow,
  rows: {
    days: unknown[][];
    series: unknown[][];
    totals: unknown[][];
    heatmap: unknown[][];
    ranked: unknown[][];
  },
): AppTraffic => {
  const windowDays = dayKeys(
    centralDayKey(Math.min(window.start, window.heatStart)),
    centralDayKey(window.end - 1),
  );
  const gaps = gapDays(rows.days, windowDays, window.today);
  const metric = (column: number) =>
    new Map(rows.series.map((row) => [str(row[0]), num(row[column])]));
  const totalsFor = (flag: number) => rows.totals.find((row) => num(row[0]) === flag);
  const currentDays = new Set(
    dayKeys(centralDayKey(window.split), centralDayKey(window.end - 1)).filter((key) =>
      gaps.has(key),
    ),
  );
  const previousDays = new Set(
    dayKeys(centralDayKey(window.start), centralDayKey(window.split - 1)).filter((key) =>
      gaps.has(key),
    ),
  );
  const comparable = currentDays.size === 0 && previousDays.size === 0;
  const total = (column: number): [number | null, number | null] => [
    num(totalsFor(1)?.[column]),
    comparable ? num(totalsFor(0)?.[column]) : null,
  ];

  const cells = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const counted = new Set<string>();
  const perWeekday = Array.from({ length: 7 }, () => new Set<string>());
  const heatFrom = centralDayKey(Math.min(window.heatStart, window.split));
  for (const row of rows.heatmap) {
    const day = str(row[0]);
    const hour = num(row[1]);
    if (gaps.has(day) || day === window.today || day < heatFrom || hour < 0 || hour > 23) continue;
    const weekday = (new Date(keyToUtc(day)).getUTCDay() + 6) % 7;
    cells[weekday][hour] += num(row[2]);
    counted.add(day);
    perWeekday[weekday].add(day);
  }
  const averaged = cells.map((row, weekday) =>
    row.map((value) =>
      perWeekday[weekday].size ? Math.round(value / perWeekday[weekday].size) : 0,
    ),
  );

  const ranked = (kind: string) =>
    rows.ranked
      .filter((row) => str(row[0]) === kind && str(row[1]).trim())
      .slice(0, RANKED_LIMIT)
      .map((row) => ({ name: str(row[1]), views: num(row[2]) }));

  return {
    people: toSeries(metric(1), window, gaps, total(1)),
    opens: toSeries(metric(2), window, gaps, total(2)),
    views: toSeries(metric(3), window, gaps, total(3)),
    heatmap: { cells: averaged, days: counted.size },
    places: ranked('place'),
    dishes: ranked('dish'),
    gaps: [...gaps].sort(),
  };
};

export const CLOUDFLARE_DAYS_QUERY =
  'query($zone: String!, $from: Date!, $to: Date!) { viewer { zones(filter: { zoneTag: $zone }) { httpRequests1dGroups(limit: 1000, filter: { date_geq: $from, date_leq: $to }) { dimensions { date } sum { pageViews } } } } }';

export const CLOUDFLARE_HOURS_QUERY =
  'query($zone: String!, $from: Time!, $to: Time!) { viewer { zones(filter: { zoneTag: $zone }) { httpRequests1hGroups(limit: 1000, filter: { datetime_geq: $from, datetime_lt: $to }) { dimensions { datetime } sum { pageViews } } } } }';

export const CLOUDFLARE_LIMITS_QUERY =
  'query($zone: String!) { viewer { zones(filter: { zoneTag: $zone }) { settings { httpRequests1hGroups { enabled maxDuration notOlderThan } httpRequests1dGroups { enabled maxDuration notOlderThan } } } } }';

export interface CloudflareLimits {
  maxDurationMs: number;
  notOlderThanMs: number;
}

export const cloudflareLimits = (
  body: unknown,
  interval: TrafficInterval,
): CloudflareLimits | null => {
  const settings = (
    body as {
      data?: { viewer?: { zones?: { settings?: Record<string, Record<string, unknown>> }[] } };
    }
  )?.data?.viewer?.zones?.[0]?.settings;
  const node = settings?.[interval === 'hour' ? 'httpRequests1hGroups' : 'httpRequests1dGroups'];
  if (node?.enabled !== true) return null;
  const maxDuration = num(node.maxDuration);
  const notOlderThan = num(node.notOlderThan);
  if (maxDuration <= 0 || notOlderThan <= 0) return null;
  return { maxDurationMs: maxDuration * 1000, notOlderThanMs: notOlderThan * 1000 };
};

const RETENTION_MARGIN_MS = HOUR_MS;

export interface CloudflarePlan {
  floor: number;
  chunks: Record<string, string>[];
}

export const cloudflarePlan = (
  window: TrafficWindow,
  limits: CloudflareLimits,
  zone: string,
  now: number,
): CloudflarePlan => {
  const oldest = now - limits.notOlderThanMs + RETENTION_MARGIN_MS;
  const chunks: Record<string, string>[] = [];
  if (window.interval === 'hour') {
    const floor = Math.max(window.start, Math.ceil(oldest / HOUR_MS) * HOUR_MS);
    const step = Math.max(HOUR_MS, Math.floor(limits.maxDurationMs / HOUR_MS) * HOUR_MS);
    for (let from = floor; from < window.end; from += step) {
      const to = Math.min(window.end, from + step);
      chunks.push({ zone, from: new Date(from).toISOString(), to: new Date(to).toISOString() });
    }
    return { floor, chunks };
  }
  const first = centralDayKey(window.start);
  const oldestDay = addDays(utcToKey(oldest), 1);
  const [, startDay] = [oldestDay, first].sort();
  const lastDay = centralDayKey(window.end - 1);
  const days = Math.max(1, Math.floor(limits.maxDurationMs / DAY_MS));
  for (let from = startDay; from <= lastDay; from = addDays(from, days)) {
    const to = addDays(from, days - 1);
    const [end] = [to, lastDay].sort();
    chunks.push({ zone, from, to: end });
  }
  return { floor: Math.max(window.start, centralMidnight(startDay)), chunks };
};

export const cloudflareError = (body: unknown): string | null => {
  const errors = (body as { errors?: { message?: string }[] | null })?.errors;
  return Array.isArray(errors) && errors.length ? (errors[0]?.message ?? 'Unknown error') : null;
};

type CloudflareGroup = {
  dimensions?: { date?: string; datetime?: string };
  sum?: { pageViews?: number };
};

const cloudflareGroups = (body: unknown): CloudflareGroup[] | null => {
  const zone = (
    body as {
      data?: { viewer?: { zones?: Record<string, unknown>[] } };
    }
  )?.data?.viewer?.zones?.[0];
  const groups = zone?.httpRequests1dGroups ?? zone?.httpRequests1hGroups;
  return Array.isArray(groups) ? (groups as CloudflareGroup[]) : null;
};

const bucketKey = (window: TrafficWindow, stamp: number) =>
  window.interval === 'hour'
    ? centralHourKey(stamp)
    : window.interval === 'day'
      ? centralDayKey(stamp)
      : mondayOf(centralDayKey(stamp));

export const toWebTraffic = (
  window: TrafficWindow,
  bodies: unknown[],
  floor = window.start,
): TrafficSeries | null => {
  const values = new Map<string, number>();
  let current = 0;
  let previous = 0;
  for (const body of bodies) {
    const groups = cloudflareGroups(body);
    if (!groups) return null;
    for (const group of groups) {
      const views = num(group.sum?.pageViews);
      const stamp = group.dimensions?.datetime
        ? Date.parse(group.dimensions.datetime)
        : group.dimensions?.date
          ? centralMidnight(group.dimensions.date)
          : Number.NaN;
      if (!Number.isFinite(stamp) || stamp < window.start || stamp >= window.end) continue;
      const key = bucketKey(window, stamp);
      values.set(key, (values.get(key) ?? 0) + views);
      if (stamp >= window.split) current += views;
      else previous += views;
    }
  }
  const firstKey = bucketKey(window, floor);
  const value = (bucket: string) => (bucket < firstKey ? null : (values.get(bucket) ?? 0));
  return {
    current: window.buckets.map(value),
    previous: window.previousBuckets.map(value),
    total: current,
    previousTotal: floor > window.start ? null : previous,
  };
};

export const trafficCacheKey = (request: TrafficRequest, window: TrafficWindow) =>
  request.range === 'last24h'
    ? `traffic:24h:${window.buckets.at(-1)}:${request.place ?? ''}`
    : `traffic:${request.from}:${request.to}:${request.interval}:${request.place ?? ''}`;
