import { assertEquals } from 'jsr:@std/assert@1';
import {
  centralDayKey,
  centralHourKey,
  centralMidnight,
  cloudflareLimits,
  cloudflarePlan,
  gapDays,
  mondayOf,
  parseTrafficRequest,
  toAppTraffic,
  toWebTraffic,
  trafficCacheKey,
  trafficQueries,
  trafficWindow,
} from './traffic.ts';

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
  assertEquals(hourly.buckets.length, 48);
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

Deno.test('toWebTraffic sums Cloudflare page views into buckets', () => {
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
  const body = {
    data: {
      viewer: {
        zones: [
          {
            httpRequests1dGroups: [
              { dimensions: { date: '2026-12-01' }, sum: { pageViews: 10 } },
              { dimensions: { date: '2026-12-03' }, sum: { pageViews: 30 } },
              { dimensions: { date: '2026-12-04' }, sum: { pageViews: 40 } },
            ],
          },
        ],
      },
    },
  };
  assertEquals(toWebTraffic(window, [body]), {
    current: [30, 40],
    previous: [10, 0],
    total: 70,
    previousTotal: 10,
  });
  assertEquals(toWebTraffic(window, [body, { errors: [{ message: 'no' }] }]), null);
});

Deno.test('cloudflareLimits reads the plan limits for the right dataset', () => {
  const body = {
    data: {
      viewer: {
        zones: [
          {
            settings: {
              httpRequests1hGroups: { enabled: true, maxDuration: 259200, notOlderThan: 604800 },
              httpRequests1dGroups: { enabled: true, maxDuration: 2678400, notOlderThan: 31536000 },
            },
          },
        ],
      },
    },
  };
  assertEquals(cloudflareLimits(body, 'hour'), {
    maxDurationMs: 259_200_000,
    notOlderThanMs: 604_800_000,
  });
  assertEquals(cloudflareLimits(body, 'week')?.maxDurationMs, 2_678_400_000);
  assertEquals(cloudflareLimits({ data: null }, 'day'), null);
});

Deno.test('cloudflarePlan splits hourly ranges into 3 day queries and stops at retention', () => {
  const window = trafficWindow(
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
  const limits = { maxDurationMs: 3 * 86_400_000, notOlderThanMs: 7 * 86_400_000 };
  const plan = cloudflarePlan(window, limits, 'zone', NOW);
  assertEquals(plan.floor > window.start, true);
  assertEquals(plan.floor >= NOW - limits.notOlderThanMs, true);
  for (const chunk of plan.chunks) {
    assertEquals(Date.parse(chunk.to) - Date.parse(chunk.from) <= limits.maxDurationMs, true);
  }
  assertEquals(plan.chunks[0].from, new Date(plan.floor).toISOString());
  assertEquals(plan.chunks.at(-1)?.to, new Date(window.end).toISOString());
  const views = toWebTraffic(
    window,
    [{ data: { viewer: { zones: [{ httpRequests1hGroups: [] }] } } }],
    plan.floor,
  );
  assertEquals(views?.previous[0], null);
  assertEquals(views?.previousTotal, null);
  assertEquals(views?.current.at(-1), 0);
});

Deno.test('cloudflarePlan covers long daily ranges in month sized queries', () => {
  const window = trafficWindow(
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
  const limits = { maxDurationMs: 31 * 86_400_000, notOlderThanMs: 365 * 86_400_000 };
  const plan = cloudflarePlan(window, limits, 'zone', NOW);
  assertEquals(plan.floor, window.start);
  assertEquals(plan.chunks.length, 6);
  assertEquals(plan.chunks.at(-1)?.to, '2026-12-04');
});

Deno.test('trafficCacheKey changes with the hour for the last 24 hours', () => {
  const request = { action: 'traffic' as const, range: 'last24h' as const, place: null };
  assertEquals(trafficCacheKey(request, trafficWindow(request, NOW)), 'traffic:24h:2026-12-04 18:');
});
