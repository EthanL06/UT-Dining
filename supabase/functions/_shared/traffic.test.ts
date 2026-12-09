import { assertEquals } from 'jsr:@std/assert@1';
import {
  centralDayKey,
  centralHourKey,
  centralMidnight,
  gapDays,
  LIVE_QUERY,
  liveCount,
  mondayOf,
  parseTrafficRequest,
  toAppTraffic,
  trafficCacheKey,
  trafficQueries,
  trafficWindow,
} from './traffic.ts';
import {
  cloudflareLimits,
  cloudflarePeopleQuery,
  cloudflarePlan,
  toWebTraffic,
} from './traffic-web.ts';

const NOW = Date.parse('2026-12-04T18:30:00-06:00');

Deno.test('parseTrafficRequest accepts the last 24 hours and valid day ranges', () => {
  assertEquals(parseTrafficRequest({ range: 'last24h' }), {
    action: 'traffic',
    range: 'last24h',
    place: null,
  });
  assertEquals(
    parseTrafficRequest({ from: '2026-11-28', to: '2026-12-04', interval: 'hour', place: ' J2 ' }),
    {
      action: 'traffic',
      range: 'days',
      from: '2026-11-28',
      to: '2026-12-04',
      interval: 'hour',
      place: 'J2',
    },
  );
});

Deno.test('parseTrafficRequest refuses bad dates, reversed ranges and odd intervals', () => {
  assertEquals(
    parseTrafficRequest({ from: '2026-13-01', to: '2026-12-04', interval: 'day' }),
    null,
  );
  assertEquals(
    parseTrafficRequest({ from: '2026-12-05', to: '2026-12-04', interval: 'day' }),
    null,
  );
  assertEquals(
    parseTrafficRequest({ from: '2026-11-01', to: '2026-12-04', interval: 'hour' }),
    null,
  );
  assertEquals(
    parseTrafficRequest({ from: '2026-12-01', to: '2026-12-04', interval: 'week' }),
    null,
  );
  assertEquals(
    parseTrafficRequest({ from: '2025-01-01', to: '2026-12-04', interval: 'week' }),
    null,
  );
  assertEquals(
    parseTrafficRequest({ from: '2026-12-01', to: '2026-12-04', interval: 'month' }),
    null,
  );
});

Deno.test('Central keys follow daylight saving time', () => {
  assertEquals(centralDayKey(Date.parse('2026-12-05T03:00:00Z')), '2026-12-04');
  assertEquals(centralHourKey(Date.parse('2026-12-05T03:00:00Z')), '2026-12-04 21');
  assertEquals(new Date(centralMidnight('2026-12-04')).toISOString(), '2026-12-04T06:00:00.000Z');
  assertEquals(new Date(centralMidnight('2026-07-04')).toISOString(), '2026-07-04T05:00:00.000Z');
  assertEquals(new Date(centralMidnight('2026-11-01')).toISOString(), '2026-11-01T05:00:00.000Z');
  assertEquals(mondayOf('2026-12-04'), '2026-11-30');
  assertEquals(mondayOf('2026-11-30'), '2026-11-30');
});

Deno.test('trafficWindow builds current and previous buckets', () => {
  const week = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-11-28',
      to: '2026-12-04',
      interval: 'day',
      place: null,
    },
    NOW,
  );
  assertEquals(week.buckets, [
    '2026-11-28',
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
  ]);
  assertEquals(week.previousBuckets[0], '2026-11-21');
  assertEquals(week.previousBuckets.at(-1), '2026-11-27');
  assertEquals(new Date(week.split).toISOString(), '2026-11-28T06:00:00.000Z');

  const hourly = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-12-03',
      to: '2026-12-04',
      interval: 'hour',
      place: null,
    },
    NOW,
  );
  assertEquals(hourly.buckets.length, 43);
  assertEquals(hourly.buckets.at(-1), '2026-12-04 18');
  assertEquals(hourly.previousBuckets.length, 43);
  assertEquals(hourly.buckets[0], '2026-12-03 00');

  const fallBack = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-11-01',
      to: '2026-11-01',
      interval: 'hour',
      place: null,
    },
    NOW,
  );
  assertEquals(fallBack.buckets.length, 24);

  const last = trafficWindow({ action: 'traffic', range: 'last24h', place: null }, NOW);
  assertEquals(last.buckets.length, 24);
  assertEquals(last.buckets.at(-1), '2026-12-04 18');
  assertEquals(last.previousBuckets.at(-1), '2026-12-03 18');

  const weeks = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-11-05',
      to: '2026-12-04',
      interval: 'week',
      place: null,
    },
    NOW,
  );
  assertEquals(weeks.buckets, [
    '2026-11-02',
    '2026-11-09',
    '2026-11-16',
    '2026-11-23',
    '2026-11-30',
  ]);
});

Deno.test('trafficQueries pass the place as a value, never inside the query', () => {
  const window = trafficWindow({ action: 'traffic', range: 'last24h', place: null }, NOW);
  const queries = trafficQueries(window, "J2'); drop table x; --");
  assertEquals(queries.heatmap.values.place, "J2'); drop table x; --");
  assertEquals(queries.heatmap.query.includes('drop table'), false);
  assertEquals(
    queries.series.query.includes(
      "formatDateTime(toTimeZone(timestamp, 'America/Chicago'), '%Y-%m-%d %H')",
    ),
    true,
  );
});

Deno.test('trafficQueries count place screens, not app routes like index or location/[location]', () => {
  const window = trafficWindow({ action: 'traffic', range: 'last24h', place: null }, NOW);
  const query = trafficQueries(window, null).ranked.query;
  const route = query.match(/match\(ifNull\(properties\.\$screen_name, '\/'\), '(.+?)'\)/)?.[1];
  const pattern = new RegExp((route ?? '').replaceAll('\\\\', '\\'));
  for (const name of ['index', 'location/[location]', 'food/[food]', 'meal-plan', 'map']) {
    assertEquals(pattern.test(name), true);
  }
  for (const name of ['J2 Dining', "Jesta' Pizza", 'Chick-fil-A – WCP']) {
    assertEquals(pattern.test(name), false);
  }
});

Deno.test('gapDays marks days with almost no events, never today', () => {
  const rows = [
    ['2026-12-01', 50_000],
    ['2026-12-02', 48_000],
    ['2026-12-03', 120],
    ['2026-12-04', 10],
  ];
  const gaps = gapDays(
    rows,
    ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
    '2026-12-04',
  );
  assertEquals([...gaps].sort(), ['2026-11-30', '2026-12-03']);
});

Deno.test('gapDays judges days against normal days, even when most of the range is missing', () => {
  const rows = [
    ...Array.from({ length: 20 }, (_, index) => [
      `2026-10-${String(index + 10).padStart(2, '0')}`,
      50_000,
    ]),
    ['2026-12-01', 300],
    ['2026-12-02', 500],
    ['2026-12-03', 400],
    ['2026-12-04', 900],
  ];
  const window = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
  assertEquals(
    [...gapDays(rows, window, '2026-12-04')],
    ['2026-12-01', '2026-12-02', '2026-12-03'],
  );
});

Deno.test('toAppTraffic fills empty buckets, hides gap days and averages the heatmap', () => {
  const window = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-12-01',
      to: '2026-12-04',
      interval: 'day',
      place: null,
    },
    NOW,
  );
  const days = [
    '2026-11-27',
    '2026-11-28',
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
  ].map((day) => [day, day === '2026-11-29' ? 5 : 40_000]);
  const traffic = toAppTraffic(window, {
    days: [...days, ['2026-12-04', 900]],
    series: [
      ['2026-12-01', 1300, 3000, 5000],
      ['2026-12-03', 1250, 2900, 4800],
      ['2026-11-29', 2, 2, 2],
    ],
    totals: [
      [1, '2400', 9000, 15000],
      [0, 2200, 8000, 14000],
    ],
    heatmap: [
      ['2026-12-01', 12, 300],
      ['2026-12-01', 25, 9],
      ['2026-12-04', 12, 999],
      ['2026-11-29', 12, 999],
    ],
    ranked: [
      ['place', 'J2 Dining', 500],
      ['dish', 'Orange Chicken', 90],
      ['place', '', 3],
      ['place', 'Kins Dining', 400],
    ],
  });
  assertEquals(traffic.people.current, [1300, 0, 1250, 0]);
  assertEquals(traffic.people.previous, [0, 0, null, 0]);
  assertEquals(traffic.people.total, 2400);
  assertEquals(traffic.people.previousTotal, null);
  assertEquals(traffic.opens.total, 9000);
  assertEquals(traffic.heatmap.cells[1][12], 300);
  assertEquals(traffic.heatmap.days, 1);
  assertEquals(traffic.places, [
    { name: 'J2 Dining', views: 500 },
    { name: 'Kins Dining', views: 400 },
  ]);
  assertEquals(traffic.dishes, [{ name: 'Orange Chicken', views: 90 }]);
  assertEquals(traffic.gaps.includes('2026-11-29'), true);
  assertEquals(traffic.gaps.includes('2026-12-01'), false);
});

Deno.test('toWebTraffic sums page loads from every batch into Central buckets', () => {
  const window = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-12-03',
      to: '2026-12-04',
      interval: 'day',
      place: null,
    },
    NOW,
  );
  const batch = (rows: [string, number][]) => ({
    data: {
      viewer: {
        zones: [
          Object.fromEntries(
            rows.map(([hour, count], index) => [
              `c${index}`,
              [{ count, dimensions: { datetimeHour: hour } }],
            ]),
          ),
        ],
      },
    },
  });
  const views = toWebTraffic(window, [
    batch([['2026-12-01T18:00:00Z', 10]]),
    batch([
      ['2026-12-03T18:00:00Z', 30],
      ['2026-12-05T03:00:00Z', 40],
    ]),
  ]);
  assertEquals(views, { current: [30, 40], previous: [10, 0], total: 70, previousTotal: 10 });
  assertEquals(toWebTraffic(window, [{ errors: [{ message: 'no' }] }]), null);
});

Deno.test('cloudflarePeopleQuery counts only page loads from people', () => {
  const query = cloudflarePeopleQuery([
    { from: '2026-12-01T00:00:00.000Z', to: '2026-12-02T00:00:00.000Z' },
    { from: '2026-12-02T00:00:00.000Z', to: '2026-12-03T00:00:00.000Z' },
  ]);
  assertEquals(query.includes('c1: httpRequestsAdaptiveGroups'), true);
  for (const part of [
    'requestSource: "eyeball"',
    'edgeResponseStatus: 200',
    'edgeResponseContentTypeName: "html"',
    'userAgent_notlike: "%ut-dining-status%"',
    'userAgent_notlike: "%sitewatch%"',
    'userAgent_notlike: "%bot%"',
  ]) {
    assertEquals(query.includes(part), true);
  }
});

Deno.test('cloudflareLimits reads the plan limits of the visits dataset', () => {
  const body = {
    data: {
      viewer: {
        zones: [
          {
            settings: {
              httpRequestsAdaptiveGroups: {
                enabled: true,
                maxDuration: 86400,
                notOlderThan: 2678400,
              },
            },
          },
        ],
      },
    },
  };
  assertEquals(cloudflareLimits(body), {
    maxDurationMs: 86_400_000,
    notOlderThanMs: 2_678_400_000,
  });
  assertEquals(cloudflareLimits({ data: null }), null);
});

Deno.test('cloudflarePlan splits ranges to the plan limit and stops at retention', () => {
  const hourly = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-11-28',
      to: '2026-12-04',
      interval: 'hour',
      place: null,
    },
    NOW,
  );
  const limits = { maxDurationMs: 86_400_000, notOlderThanMs: 10 * 86_400_000 };
  const plan = cloudflarePlan(hourly, limits, NOW);
  assertEquals(plan.floor > hourly.start, true);
  for (const chunk of plan.chunks) {
    assertEquals(Date.parse(chunk.to) - Date.parse(chunk.from) <= limits.maxDurationMs, true);
  }
  assertEquals(plan.chunks[0].from, new Date(plan.floor).toISOString());
  assertEquals(plan.chunks.at(-1)?.to, new Date(hourly.end).toISOString());
  const empty = { data: { viewer: { zones: [{ c0: [] }] } } };
  const views = toWebTraffic(hourly, [empty], plan.floor);
  assertEquals(views?.previous[0], null);
  assertEquals(views?.previousTotal, null);
  assertEquals(views?.current.at(-1), 0);

  const weekly = trafficWindow(
    {
      action: 'traffic',
      range: 'days',
      from: '2026-09-06',
      to: '2026-12-04',
      interval: 'week',
      place: null,
    },
    NOW,
  );
  const long = cloudflarePlan(
    weekly,
    { maxDurationMs: 86_400_000, notOlderThanMs: 31 * 86_400_000 },
    NOW,
  );
  assertEquals(long.floor > weekly.split, true);
  assertEquals(long.chunks.length <= 32, true);
});

Deno.test('trafficCacheKey changes with the hour for the last 24 hours', () => {
  const request = { action: 'traffic' as const, range: 'last24h' as const, place: null };
  assertEquals(
    trafficCacheKey(request, trafficWindow(request, NOW)),
    'traffic:v3:24h:2026-12-04 18:',
  );
});

Deno.test('the live query counts people seen in the last few minutes', () => {
  assertEquals(LIVE_QUERY.query.includes('uniq(distinct_id)'), true);
  assertEquals(LIVE_QUERY.query.includes('interval 5 minute'), true);
  assertEquals(liveCount([[42]]), 42);
  assertEquals(liveCount([]), 0);
});
