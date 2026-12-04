import { assertEquals } from 'jsr:@std/assert@1';
import {
  completeDays,
  expoErrorDetail,
  insightsVariables,
  storeRuntimes,
  toInsightsSummary,
} from './expo-insights.ts';

const NOW = Date.parse('2026-12-03T01:15:00.000Z');

const runtimeBody = (block: unknown) => ({
  data: { app: { byId: { updateChannelByName: { runtimeInsights: block } } } },
});

Deno.test('storeRuntimes keeps the newest store runtimes once each', () => {
  const body = {
    data: {
      app: {
        byId: {
          builds: [
            { runtimeVersion: '2.0.0' },
            { runtimeVersion: '2.0.0' },
            { runtimeVersion: '1.10.0' },
            { runtimeVersion: '1.2.2' },
            { runtimeVersion: null },
            { runtimeVersion: '1.2.0' },
            { runtimeVersion: '1.1.0' },
          ],
        },
      },
    },
  };
  assertEquals(storeRuntimes(body), ['2.0.0', '1.10.0', '1.2.2', '1.2.0']);
  assertEquals(storeRuntimes(null), []);
});

Deno.test('completeDays reads each label as the end of its day and skips the running day', () => {
  assertEquals(
    completeDays(
      ['2026-12-02T00:00:00.000Z', '2026-12-03T00:00:00.000Z', '2026-12-04T00:00:00.000Z'],
      NOW,
    ),
    [
      { index: 0, date: '2026-12-01' },
      { index: 1, date: '2026-12-02' },
    ],
  );
});

Deno.test('insightsVariables builds day, week and month timespans ending now', () => {
  const variables = insightsVariables('app', NOW, { runtime: '2.0.0' });
  assertEquals(variables.appId, 'app');
  assertEquals(variables.runtime, '2.0.0');
  assertEquals(variables.day, {
    start: '2026-12-02T01:15:00.000Z',
    end: '2026-12-03T01:15:00.000Z',
  });
  assertEquals(variables.month, {
    start: '2026-11-03T01:15:00.000Z',
    end: '2026-12-03T01:15:00.000Z',
  });
});

Deno.test('toInsightsSummary adds app store and update users per version', () => {
  const current = runtimeBody({
    day: 1000,
    week: 1020,
    month: 1030,
    series: {
      data: {
        labels: [
          '2026-12-01T00:00:00.000Z',
          '2026-12-02T00:00:00.000Z',
          '2026-12-03T00:00:00.000Z',
          '2026-12-04T00:00:00.000Z',
        ],
        datasets: [
          { label: 'Embedded update', data: [0, 67, 900, 150] },
          { label: 'abc', data: [null, null, 61, 40] },
        ],
      },
    },
    updates: [
      {
        group: 'g1',
        message: 'fix: menus\n\nmore',
        createdAt: '2026-12-02T10:00:00.000Z',
        insights: { day: 30, week: 61, month: 61 },
      },
    ],
  });
  const old = runtimeBody({ day: 0, week: 0, month: 0, series: null, updates: [] });

  const summary = toInsightsSummary(
    [
      { version: '2.0.0', body: current },
      { version: '1.2.2', body: old },
    ],
    { data: { app: { byId: { insights: { hasEventsFromExpoInsightsClientModule: false } } } } },
    NOW,
  );

  assertEquals(summary.users, { day: 1030, week: 1081, month: 1091 });
  assertEquals(summary.versions, [{ version: '2.0.0', day: 1030, week: 1081, month: 1091 }]);
  assertEquals(summary.updates, [
    {
      group: 'g1',
      version: '2.0.0',
      message: 'fix: menus',
      createdAt: '2026-12-02T10:00:00.000Z',
      day: 30,
      week: 61,
      month: 61,
    },
  ]);
  assertEquals(summary.daily, [
    { date: '2026-12-01', users: 67 },
    { date: '2026-12-02', users: 961 },
  ]);
  assertEquals(summary.launches, { status: 'waiting' });
  assertEquals(summary.checkedAt, '2026-12-03T01:15:00.000Z');
});

Deno.test('toInsightsSummary reads launches by platform once Insights has events', () => {
  const launches = {
    data: {
      app: {
        byId: {
          insights: {
            hasEventsFromExpoInsightsClientModule: true,
            day: 900,
            week: 1000,
            month: 1100,
            platforms: {
              data: {
                labels: ['2026-12-02T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
                datasets: [
                  { label: 'android', data: [1, 3] },
                  { label: 'ios', data: [10, 880] },
                ],
              },
            },
          },
        },
      },
    },
  };
  assertEquals(toInsightsSummary([], launches, NOW).launches, {
    status: 'ready',
    day: 900,
    week: 1000,
    month: 1100,
    platforms: [
      { label: 'ios', users: 880 },
      { label: 'android', users: 3 },
    ],
  });
});

Deno.test('expoErrorDetail returns the first GraphQL error', () => {
  assertEquals(
    expoErrorDetail({ errors: [{ message: 'Alias limit exceeded.' }] }),
    'Alias limit exceeded.',
  );
  assertEquals(expoErrorDetail({ data: {} }), null);
});
