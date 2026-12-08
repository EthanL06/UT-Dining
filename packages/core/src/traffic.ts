import { addDaysToDateKey, daysBetweenDateKeys, formatCentralDateKey } from './central-time.ts';

export type TrafficInterval = 'hour' | 'day' | 'week';
export type TrafficRange = '24h' | '7d' | '30d' | '90d' | 'custom';
export type TrafficMetric = 'people' | 'opens' | 'views' | 'web';

export interface TrafficSeries {
  current: (number | null)[];
  previous: (number | null)[];
  total: number | null;
  previousTotal: number | null;
}

export interface RankedName {
  name: string;
  views: number;
}

export type TrafficSource<T> =
  | ({ status: 'ready' } & T)
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string }
  | { status: 'unavailable'; detail: string };

export interface AppTraffic {
  people: TrafficSeries;
  opens: TrafficSeries;
  views: TrafficSeries;
  heatmap: { cells: number[][]; days: number };
  places: RankedName[];
  dishes: RankedName[];
  gaps: string[];
}

export type TrafficReport =
  | {
      status: 'ready';
      checkedAt: string;
      interval: TrafficInterval;
      buckets: string[];
      previousBuckets: string[];
      today: string;
      place: string | null;
      app: TrafficSource<AppTraffic>;
      web: TrafficSource<{ views: TrafficSeries }>;
    }
  | { status: 'unknown_place' };

export type ReadyTrafficReport = Extract<TrafficReport, { status: 'ready' }>;

export interface TrafficSelection {
  range: TrafficRange;
  interval: TrafficInterval;
  from?: string;
  to?: string;
  place?: string | null;
}

export type TrafficRequestBody =
  | { action: 'traffic'; range: 'last24h'; place?: string }
  | { action: 'traffic'; from: string; to: string; interval: TrafficInterval; place?: string };

export const TRAFFIC_RANGES: { id: TrafficRange; label: string }[] = [
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
];

export const TRAFFIC_INTERVAL_LABELS: Record<TrafficInterval, string> = {
  hour: 'Hour',
  day: 'Day',
  week: 'Week',
};

export const TRAFFIC_METRICS: { id: TrafficMetric; label: string }[] = [
  { id: 'people', label: 'People' },
  { id: 'opens', label: 'App Opens' },
  { id: 'views', label: 'Menu Views' },
  { id: 'web', label: 'Website Views' },
];

export const MAX_TRAFFIC_DAYS = 366;
const RANGE_DAYS: Record<Exclude<TrafficRange, 'custom'>, number> = {
  '24h': 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export const trafficSpan = (selection: TrafficSelection, today: string) => {
  if (selection.range === 'custom' && selection.from && selection.to) {
    return { from: selection.from, to: selection.to };
  }
  const days = RANGE_DAYS[selection.range === 'custom' ? '7d' : selection.range];
  return { from: addDaysToDateKey(today, 1 - days), to: today };
};

export const spanDays = (from: string, to: string) => daysBetweenDateKeys(from, to) + 1;

export const allowedIntervals = (range: TrafficRange, days: number): TrafficInterval[] => {
  if (range === '24h') return ['hour'];
  return (['hour', 'day', 'week'] as const).filter((interval) =>
    interval === 'hour' ? days <= 7 : interval === 'week' ? days >= 14 : true,
  );
};

export const settleInterval = (selection: TrafficSelection, today: string): TrafficInterval => {
  const { from, to } = trafficSpan(selection, today);
  const allowed = allowedIntervals(selection.range, spanDays(from, to));
  if (allowed.includes(selection.interval)) return selection.interval;
  return allowed.includes('day') ? 'day' : allowed[0];
};

export const trafficRequest = (selection: TrafficSelection, today: string): TrafficRequestBody => {
  const place = selection.place ? { place: selection.place } : {};
  if (selection.range === '24h') return { action: 'traffic', range: 'last24h', ...place };
  const { from, to } = trafficSpan(selection, today);
  return { action: 'traffic', from, to, interval: settleInterval(selection, today), ...place };
};

export const isValidCustomSpan = (from: string, to: string, today: string) =>
  from <= to && to <= today && spanDays(from, to) <= MAX_TRAFFIC_DAYS;

export type MetricSeries =
  | { status: 'ready'; series: TrafficSeries }
  | { status: 'not_configured'; missing: string[] }
  | { status: 'failed'; detail: string }
  | { status: 'unavailable'; detail: string };

const toMetricSeries = <T>(
  source: TrafficSource<T>,
  pick: (ready: T) => TrafficSeries,
): MetricSeries => {
  switch (source.status) {
    case 'ready':
      return { status: 'ready', series: pick(source) };
    case 'not_configured':
      return { status: 'not_configured', missing: source.missing };
    case 'failed':
      return { status: 'failed', detail: source.detail };
    case 'unavailable':
      return { status: 'unavailable', detail: source.detail };
  }
};

export const metricSeries = (report: ReadyTrafficReport, metric: TrafficMetric): MetricSeries =>
  metric === 'web'
    ? toMetricSeries(report.web, (web) => web.views)
    : toMetricSeries(report.app, (app) => app[metric]);

export const formatTrafficCount = (value: number) =>
  value >= 100_000
    ? `${(value / 1000).toFixed(0)}k`
    : value >= 10_000
      ? `${(value / 1000).toFixed(1)}k`
      : Math.round(value).toLocaleString('en-US');

export const trafficDelta = (total: number | null, previous: number | null): number | null =>
  total === null || previous === null || previous === 0
    ? null
    : ((total - previous) / previous) * 100;

export const formatDelta = (delta: number | null) =>
  delta === null
    ? 'No comparison'
    : `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}% vs before`;

export const trafficHourLabel = (hour: number) =>
  `${String(hour % 12 || 12).padStart(2, '0')}:00 ${hour < 12 ? 'AM' : 'PM'}`;

export const bucketLabel = (bucket: string, interval: TrafficInterval) => {
  const day = bucket.slice(0, 10);
  const date = formatCentralDateKey(day, { weekday: 'short', month: 'short', day: 'numeric' });
  switch (interval) {
    case 'hour':
      return `${date}, ${trafficHourLabel(Number(bucket.slice(11, 13)))}`;
    case 'day':
      return date;
    case 'week':
      return `Week of ${formatCentralDateKey(day, { month: 'short', day: 'numeric' })}`;
  }
};

export const axisLabel = (bucket: string, interval: TrafficInterval, sameDay: boolean) => {
  if (interval === 'hour' && sameDay) return trafficHourLabel(Number(bucket.slice(11, 13)));
  return formatCentralDateKey(bucket.slice(0, 10), { month: 'short', day: 'numeric' });
};

export const axisTicks = (buckets: string[], interval: TrafficInterval, count = 6) => {
  const n = buckets.length;
  if (n === 0) return [];
  const sameDay = buckets[0].slice(0, 10) === buckets[n - 1].slice(0, 10) || n <= 25;
  const step = Math.max(1, Math.ceil(n / count));
  const indexes: number[] = [];
  for (let index = 0; index < n; index += step) indexes.push(index);
  return indexes.map((index) => ({
    index,
    fraction: n === 1 ? 0.5 : index / (n - 1),
    label: axisLabel(buckets[index], interval, sameDay),
  }));
};

const NICE_STEPS = [1.2, 1.5, 3, 6, 9, 12];

export const niceMax = (values: (number | null)[]) => {
  const peak = Math.max(0, ...values.filter((value): value is number => value !== null));
  if (peak === 0) return 1;
  const raw = peak * 1.1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = NICE_STEPS.find((candidate) => candidate * power >= raw) ?? 12;
  return step * power;
};

export const valueTicks = (max: number) => [max, (max * 2) / 3, max / 3, 0];

export const chartPaths = (
  values: (number | null)[],
  max: number,
  width: number,
  height: number,
) => {
  const n = values.length;
  const x = (index: number) => (n === 1 ? width / 2 : (index / (n - 1)) * width);
  const y = (value: number) => height - (value / max) * height;
  const runs: { start: number; points: string[] }[] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    const last = runs.at(-1);
    const point = `${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
    if (last && values[index - 1] !== null && index > 0) last.points.push(point);
    else runs.push({ start: index, points: [point] });
  });
  const line = runs.map((run) => `M${run.points.join(' L')}`).join(' ');
  const area = runs
    .map((run) => {
      const end = run.start + run.points.length - 1;
      return `M${x(run.start).toFixed(1)} ${height} L${run.points.join(' L')} L${x(end).toFixed(1)} ${height} Z`;
    })
    .join(' ');
  const gaps = values
    .map((value, index) => (value === null ? index : -1))
    .filter((index) => index >= 0);
  return { line, area, gaps };
};

export const hoverIndexAt = (fraction: number, count: number) =>
  count <= 1 ? 0 : Math.max(0, Math.min(count - 1, Math.round(fraction * (count - 1))));

export const pointFraction = (index: number, count: number) =>
  count <= 1 ? 0.5 : index / (count - 1);

export const HEAT_LEVELS = 5;

export const heatLevel = (value: number, max: number) =>
  max <= 0 || value <= 0
    ? 0
    : Math.min(HEAT_LEVELS - 1, Math.floor((value / max) ** 0.8 * HEAT_LEVELS));

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_PLURAL = [
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
  'Sundays',
];

export const heatCellLabel = (weekday: number, hour: number, value: number) =>
  `${WEEKDAY_PLURAL[weekday]} ${trafficHourLabel(hour)}: about ${formatTrafficCount(value)}`;

export const busiestSlot = (cells: number[][]) => {
  let best = { weekday: 0, hour: 0, value: 0 };
  cells.forEach((row, weekday) => {
    row.forEach((value, hour) => {
      if (value > best.value) best = { weekday, hour, value };
    });
  });
  return best.value > 0
    ? { ...best, label: `${WEEKDAY_SHORT[best.weekday]} ${trafficHourLabel(best.hour)}` }
    : null;
};

export const busiestHourOn = (cells: number[][], weekday: number) => {
  const row = cells[weekday] ?? [];
  const peak = Math.max(0, ...row);
  return peak > 0
    ? { hour: row.indexOf(peak), label: trafficHourLabel(row.indexOf(peak)), value: peak }
    : null;
};

export const weekdayPlural = (weekday: number) => WEEKDAY_PLURAL[weekday] ?? '';

export type TrafficQueryState =
  | { status: 'pending' }
  | { status: 'error' }
  | { status: 'success'; data: TrafficReport };

export type TrafficView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'unknown_place' }
  | { kind: 'ready'; report: ReadyTrafficReport };

export const trafficView = (query: TrafficQueryState): TrafficView => {
  switch (query.status) {
    case 'pending':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error' };
    case 'success':
      return query.data.status === 'ready'
        ? { kind: 'ready', report: query.data }
        : { kind: 'unknown_place' };
  }
};

export const sourceNotice = (source: MetricSeries) => {
  switch (source.status) {
    case 'ready':
      return null;
    case 'not_configured':
      return `Add ${source.missing.join(' and ')} to the admin-tools function to see this.`;
    case 'failed':
      return `${source.detail}. Try again in a few minutes.`;
    case 'unavailable':
      return `${source.detail}.`;
  }
};

export const rangeSummary = (selection: TrafficSelection, today: string) => {
  if (selection.range === '24h') return 'Last 24 hours';
  const { from, to } = trafficSpan(selection, today);
  const short = (key: string) => formatCentralDateKey(key, { month: 'short', day: 'numeric' });
  return `${short(from)} to ${short(to)}`;
};

export const RUSH_FIRST_HOUR = 6;

export const rushHourBars = (cells: number[][], weekday: number) =>
  (cells[weekday] ?? []).slice(RUSH_FIRST_HOUR).map((value, index) => ({
    hour: index + RUSH_FIRST_HOUR,
    value,
  }));

export const quietestWeekday = (cells: number[][]) => {
  const totals = cells.slice(0, 5).map((row) => row.reduce((sum, value) => sum + value, 0));
  const busiest = Math.max(...totals);
  if (!(busiest > 0)) return null;
  const quietest = Math.min(...totals);
  const weekday = totals.indexOf(quietest);
  return {
    weekday,
    label: WEEKDAY_PLURAL[weekday]?.slice(0, -1) ?? '',
    share: 1 - quietest / busiest,
  };
};
