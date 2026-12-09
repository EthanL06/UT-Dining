import { assertEquals, assertStrictEquals } from 'jsr:@std/assert@1';
import { appUsersQueries, withPostHogVersions } from './app-users.ts';
import type { InsightsSummary } from './expo-insights.ts';

const summary: InsightsSummary = {
  status: 'ready',
  checkedAt: '2026-12-20T12:00:00.000Z',
  users: { day: 1000, week: 1200, month: 1300 },
  versions: [
    { version: '2.2.0', day: 900, week: 1000, month: 1050 },
    { version: '2.1.0', day: 100, week: 200, month: 250 },
  ],
  updates: [],
  daily: [
    { date: '2026-12-18', users: 1000 },
    { date: '2026-12-19', users: 990 },
  ],
  launches: { status: 'waiting' },
};

Deno.test('withPostHogVersions adds versions newer than any Expo counts', () => {
  const result = withPostHogVersions(
    summary,
    [
      ['2.3.0', 300, 400, 400],
      ['2.2.0', 600, 900, 1000],
      ['1.2.5', 5, 9, 12],
      [null, 1, 1, 1],
    ],
    [
      ['2026-12-19', '2.3.0', 250],
      ['2026-12-19', '2.2.0', 700],
      ['2026-12-20', '2.3.0', 300],
    ],
  );
  assertEquals(
    result.versions.map((row) => row.version),
    ['2.3.0', '2.2.0', '2.1.0'],
  );
  assertEquals(result.versions[0], { version: '2.3.0', day: 300, week: 400, month: 400 });
  assertEquals(result.users, { day: 1300, week: 1600, month: 1700 });
  assertEquals(result.daily, [
    { date: '2026-12-18', users: 1000 },
    { date: '2026-12-19', users: 1240 },
    { date: '2026-12-20', users: 300 },
  ]);
});

Deno.test('withPostHogVersions changes nothing while every version is on Expo', () => {
  assertStrictEquals(withPostHogVersions(summary, [['2.2.0', 1, 1, 1]], []), summary);
});

Deno.test('appUsersQueries counts the App Store app only, over 30 days', () => {
  const { versions, daily } = appUsersQueries(Date.parse('2026-12-20T12:00:00Z'));
  assertEquals(
    versions.query.includes("properties.$app_namespace = 'com.ethanl06.ut-dining'"),
    true,
  );
  assertEquals(
    [versions.values.start, versions.values.day],
    ['2026-11-20 00:00:00', '2026-12-19 12:00:00'],
  );
  assertEquals(daily.query.includes('group by day, version'), true);
});
