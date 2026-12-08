import { describe, expect, it } from 'vitest';
import {
  allowedIntervals,
  axisTicks,
  bucketLabel,
  busiestHourOn,
  busiestSlot,
  chartPaths,
  formatDelta,
  formatTrafficCount,
  heatLevel,
  hoverIndexAt,
  isValidCustomSpan,
  metricSeries,
  niceMax,
  quietestWeekday,
  type ReadyTrafficReport,
  rangeSummary,
  rushHourBars,
  settleInterval,
  sourceNotice,
  trafficDelta,
  trafficRequest,
  trafficView,
} from './traffic.ts';

const TODAY = '2026-12-04';

const series = (current: (number | null)[]) => ({
  current,
  previous: current.map(() => 1),
  total: 10,
  previousTotal: 8,
});

const report: ReadyTrafficReport = {
  status: 'ready',
  checkedAt: '2026-12-04T18:00:00.000Z',
  interval: 'day',
  buckets: ['2026-12-03', '2026-12-04'],
  previousBuckets: ['2026-12-01', '2026-12-02'],
  today: TODAY,
  place: null,
  app: {
    status: 'ready',
    people: series([5, 6]),
    opens: series([7, 8]),
    views: series([9, null]),
    heatmap: { cells: [], days: 0 },
    places: [],
    dishes: [],
    gaps: [],
  },
  web: { status: 'not_configured', missing: ['ADMIN_CLOUDFLARE_API_TOKEN'] },
};

describe('traffic requests', () => {
  it('asks for the last 24 hours by hour', () => {
    expect(trafficRequest({ range: '24h', interval: 'day' }, TODAY)).toEqual({
      action: 'traffic',
      range: 'last24h',
    });
  });

  it('turns presets into Central date spans ending today', () => {
    expect(trafficRequest({ range: '7d', interval: 'hour', place: 'J2 Dining' }, TODAY)).toEqual({
      action: 'traffic',
      from: '2026-11-28',
      to: TODAY,
      interval: 'hour',
      place: 'J2 Dining',
    });
    expect(trafficRequest({ range: '90d', interval: 'week' }, TODAY)).toMatchObject({
      from: '2026-09-06',
      interval: 'week',
    });
  });

  it('falls back to a valid interval for the span', () => {
    expect(settleInterval({ range: '30d', interval: 'hour' }, TODAY)).toBe('day');
    expect(settleInterval({ range: '7d', interval: 'week' }, TODAY)).toBe('day');
    expect(settleInterval({ range: '24h', interval: 'day' }, TODAY)).toBe('hour');
    expect(allowedIntervals('custom', 3)).toEqual(['hour', 'day']);
    expect(allowedIntervals('custom', 30)).toEqual(['day', 'week']);
  });

  it('uses custom dates when both are set', () => {
    expect(
      trafficRequest(
        { range: 'custom', interval: 'day', from: '2026-10-01', to: '2026-10-31' },
        TODAY,
      ),
    ).toEqual({ action: 'traffic', from: '2026-10-01', to: '2026-10-31', interval: 'day' });
    expect(isValidCustomSpan('2026-10-01', '2026-10-31', TODAY)).toBe(true);
    expect(isValidCustomSpan('2026-10-31', '2026-10-01', TODAY)).toBe(false);
    expect(isValidCustomSpan('2026-10-01', '2026-12-05', TODAY)).toBe(false);
    expect(isValidCustomSpan('2025-01-01', TODAY, TODAY)).toBe(false);
  });

  it('summarizes the range', () => {
    expect(rangeSummary({ range: '24h', interval: 'hour' }, TODAY)).toBe('Last 24 hours');
    expect(rangeSummary({ range: '7d', interval: 'day' }, TODAY)).toBe('Nov 28 to Dec 4');
  });
});

describe('traffic numbers', () => {
  it('picks a metric or says why it is missing', () => {
    expect(metricSeries(report, 'opens')).toEqual({ status: 'ready', series: series([7, 8]) });
    const web = metricSeries(report, 'web');
    expect(web.status).toBe('not_configured');
    expect(sourceNotice(web)).toBe(
      'Add ADMIN_CLOUDFLARE_API_TOKEN to the admin-tools function to see this.',
    );
    expect(sourceNotice({ status: 'failed', detail: 'PostHog answered 500' })).toBe(
      'PostHog answered 500. Try again in a few minutes.',
    );
    expect(
      sourceNotice({
        status: 'unavailable',
        detail:
          'Cloudflare keeps hourly website views for 7 days only. Pick a more recent range or Day',
      }),
    ).toBe(
      'Cloudflare keeps hourly website views for 7 days only. Pick a more recent range or Day.',
    );
  });

  it('compares with the previous period only when both are known', () => {
    expect(trafficDelta(110, 100)).toBeCloseTo(10);
    expect(trafficDelta(110, null)).toBeNull();
    expect(trafficDelta(null, 100)).toBeNull();
    expect(trafficDelta(5, 0)).toBeNull();
    expect(formatDelta(4.25)).toBe('+4.3% vs before');
    expect(formatDelta(-3)).toBe('−3.0% vs before');
    expect(formatDelta(null)).toBe('No comparison');
  });

  it('formats counts', () => {
    expect(formatTrafficCount(1234.4)).toBe('1,234');
    expect(formatTrafficCount(12_345)).toBe('12.3k');
    expect(formatTrafficCount(123_456)).toBe('123k');
  });
});

describe('traffic chart geometry', () => {
  it('rounds the top of the chart up', () => {
    expect(niceMax([0, null])).toBe(1);
    expect(niceMax([90])).toBe(120);
    expect(niceMax([1300, 800])).toBe(1500);
  });

  it('breaks the line at days with no data', () => {
    const paths = chartPaths([10, 20, null, 20], 20, 300, 100);
    expect(paths.line).toBe('M0.0 50.0 L100.0 0.0 M300.0 0.0');
    expect(paths.area).toBe(
      'M0.0 100 L0.0 50.0 L100.0 0.0 L100.0 100 Z M300.0 100 L300.0 0.0 L300.0 100 Z',
    );
    expect(paths.gaps).toEqual([2]);
  });

  it('maps a pointer to the nearest point', () => {
    expect(hoverIndexAt(0, 7)).toBe(0);
    expect(hoverIndexAt(0.49, 7)).toBe(3);
    expect(hoverIndexAt(1.4, 7)).toBe(6);
    expect(hoverIndexAt(0.5, 1)).toBe(0);
  });

  it('labels buckets in Central time', () => {
    expect(bucketLabel('2026-12-03 13', 'hour')).toBe('Thu, Dec 3, 01:00 PM');
    expect(bucketLabel('2026-12-03', 'day')).toBe('Thu, Dec 3');
    expect(bucketLabel('2026-11-30', 'week')).toBe('Week of Nov 30');
    const hours = Array.from(
      { length: 24 },
      (_, hour) => `2026-12-04 ${String(hour).padStart(2, '0')}`,
    );
    expect(axisTicks(hours, 'hour', 4).map((tick) => tick.label)).toEqual([
      '12:00 AM',
      '06:00 AM',
      '12:00 PM',
      '06:00 PM',
    ]);
  });
});

describe('rush hours', () => {
  const cells = Array.from({ length: 7 }, (_, weekday) =>
    Array.from({ length: 24 }, (_, hour) =>
      weekday === 2 && hour === 12 ? 300 : hour === 18 ? 100 : 0,
    ),
  );

  it('finds the busiest time', () => {
    expect(busiestSlot(cells)).toEqual({ weekday: 2, hour: 12, value: 300, label: 'Wed 12:00 PM' });
    expect(busiestHourOn(cells, 0)).toEqual({ hour: 18, label: '06:00 PM', value: 100 });
    expect(busiestSlot([[0]])).toBeNull();
  });

  it('lists one weekday from 6 AM and finds the quietest weekday', () => {
    const bars = rushHourBars(cells, 2);
    expect(bars).toHaveLength(18);
    expect(bars[0]).toEqual({ hour: 6, value: 0 });
    expect(bars[6]).toEqual({ hour: 12, value: 300 });
    expect(quietestWeekday(cells)).toEqual({ weekday: 0, label: 'Monday', share: 0.75 });
    expect(quietestWeekday([[0], [0]])).toBeNull();
  });

  it('shades cells in five steps', () => {
    expect(heatLevel(0, 300)).toBe(0);
    expect(heatLevel(300, 300)).toBe(4);
    expect(heatLevel(100, 300)).toBe(2);
    expect(heatLevel(5, 0)).toBe(0);
  });
});

describe('trafficView', () => {
  it('keeps loading apart from the answer', () => {
    expect(trafficView({ status: 'pending' })).toEqual({ kind: 'loading' });
    expect(trafficView({ status: 'error' })).toEqual({ kind: 'error' });
    expect(trafficView({ status: 'success', data: { status: 'unknown_place' } })).toEqual({
      kind: 'unknown_place',
    });
    expect(trafficView({ status: 'success', data: report })).toEqual({ kind: 'ready', report });
  });
});
