import { describe, expect, it } from 'vitest';
import {
  checkpointFor,
  checkpointMarker,
  cohortUsers,
  countsQuery,
  issueTitle,
  newIssues,
  otaRelease,
  parseCounts,
  parseUsers,
  parseVersions,
  postedCheckpoints,
  previousVersion,
  type Release,
  releaseKey,
  renderReport,
  runtimeUsers,
  selfHostedRelease,
  storeRelease,
  usersQuery,
  verdict,
} from './health.ts';

const store: Release = {
  kind: 'store',
  version: '2.1.1',
  previous: '2.1.0',
  releasedAt: '2026-12-10T16:00:00Z',
};

const ota: Release = {
  kind: 'ota',
  source: 'eas',
  version: '2.1.1',
  group: 'group-abcdef12',
  updateId: 'update-ios-1',
  message: 'fix: menu crash',
  releasedAt: '2026-12-12T02:00:00Z',
};

const insights = (embedded: number, updates: [string, number][]) => ({
  data: {
    app: {
      byId: {
        updateChannelByName: {
          runtimeInsights: {
            embedded,
            updates: updates.map(([group, users]) => ({ group, insights: { users } })),
          },
        },
      },
    },
  },
});

describe('releases', () => {
  it('reads the App Store version and picks the previous store runtime', () => {
    const lookup = {
      results: [{ version: '2.1.1', currentVersionReleaseDate: '2026-12-10T16:00:00Z' }],
    };
    expect(storeRelease(lookup, ['2.0.0', '2.1.1', '2.1.0', '1.9.0'])).toEqual(store);
    expect(storeRelease({ results: [] }, [])).toBeNull();
  });

  it('sorts versions by number, not text', () => {
    expect(previousVersion(['2.9.0', '2.10.0', '2.11.0'], '2.11.0')).toBe('2.10.0');
    expect(previousVersion(['2.1.1'], '2.1.1')).toBeNull();
  });

  it('takes the newest iOS update on the production branch', () => {
    const updates = [
      {
        id: 'old',
        group: 'g0',
        platform: 'ios',
        createdAt: '2026-12-01T00:00:00Z',
        runtimeVersion: '2.1.1',
        message: 'old',
      },
      {
        id: 'android',
        group: 'g2',
        platform: 'android',
        createdAt: '2026-12-13T00:00:00Z',
        runtimeVersion: '2.1.1',
        message: 'x',
      },
      {
        id: 'update-ios-1',
        group: 'group-abcdef12',
        platform: 'ios',
        createdAt: '2026-12-12T02:00:00Z',
        runtimeVersion: '2.1.1',
        message: 'fix: menu crash\n\nmore',
      },
    ];
    expect(otaRelease(updates)).toEqual(ota);
    expect(otaRelease(null)).toBeNull();
  });

  it('keys App Store and OTA releases apart', () => {
    expect(releaseKey(store)).toBe('store-2.1.1');
    expect(releaseKey(ota)).toBe('ota-group-abcdef12');
  });
});

describe('queries', () => {
  it('splits App Store errors by app version since the release', () => {
    const query = countsQuery(store);
    expect(query).toContain("if(properties.$app_version = '2.1.1', 'current', 'previous')");
    expect(query).toContain("properties.$app_version in ('2.1.1', '2.1.0')");
    expect(query).toContain("toDateTime('2026-12-10 16:00:00')");
    expect(query).toContain("properties.$app_namespace = 'com.ethanl06.ut-dining'");
  });

  it('splits OTA errors by update id within the app version', () => {
    const query = countsQuery(ota);
    expect(query).toContain("if(properties.update_id = 'update-ios-1', 'current', 'previous')");
    expect(query).toContain("properties.$app_version = '2.1.1'");
  });

  it('escapes quotes', () => {
    expect(countsQuery({ ...store, version: "2'1" })).toContain("'2\\'1'");
  });
});

describe('parsing', () => {
  it('reads error counts per cohort', () => {
    expect(
      parseCounts({
        results: [
          ['current', 12, 2],
          ['previous', '40', 1],
          ['other', 9, 9],
        ],
      }),
    ).toEqual({ current: { errors: 12, crashes: 2 }, previous: { errors: 40, crashes: 1 } });
    expect(parseCounts(null)).toEqual({
      current: { errors: 0, crashes: 0 },
      previous: { errors: 0, crashes: 0 },
    });
  });

  it('lists errors only the new version has, most common first', () => {
    const body = {
      results: [
        ['current', 'a', 3, '["TypeError"]', '["x is undefined"]'],
        ['current', 'b', 9, ['RangeError'], ['too deep']],
        ['previous', 'a', 50, '["TypeError"]', '["x is undefined"]'],
        ['current', 'c', 1, null, null],
        ['current', null, 4, null, null],
      ],
    };
    expect(newIssues(body)).toEqual([
      { id: 'b', title: 'RangeError: too deep', count: 9 },
      { id: 'c', title: 'Unknown error', count: 1 },
    ]);
  });

  it('shortens long error titles', () => {
    expect(issueTitle('Error', 'x'.repeat(300))).toHaveLength(100);
  });

  it('adds up EAS users per update group', () => {
    const users = runtimeUsers(
      insights(100, [
        ['g1', 40],
        ['g2', 10],
      ]),
    );
    expect(users.embedded).toBe(100);
    expect(users.groups.get('g1')).toBe(40);
    expect(runtimeUsers({}).embedded).toBe(0);
  });

  it('counts App Store users per version and OTA users per update', () => {
    const current = runtimeUsers(
      insights(100, [
        ['group-abcdef12', 40],
        ['g2', 10],
      ]),
    );
    const previous = runtimeUsers(insights(500, []));
    expect(cohortUsers(store, current, previous)).toEqual({ current: 150, previous: 500 });
    expect(cohortUsers(ota, current, null)).toEqual({ current: 40, previous: 110 });
  });
});

describe('verdict', () => {
  const stats = (users: number, errors: number) => ({ users, errors, crashes: 0 });

  it('waits for enough users', () => {
    expect(verdict({ current: stats(20, 30), previous: stats(1000, 10), newIssues: [] })).toEqual({
      status: 'too-early',
    });
  });

  it('flags a rate at least 1.5 times the previous one', () => {
    expect(verdict({ current: stats(100, 20), previous: stats(1000, 100), newIssues: [] })).toEqual(
      { status: 'flagged', ratio: 2 },
    );
  });

  it('stays healthy below the ratio or with only a few errors', () => {
    expect(
      verdict({ current: stats(100, 12), previous: stats(1000, 100), newIssues: [] }).status,
    ).toBe('healthy');
    expect(
      verdict({ current: stats(100, 5), previous: stats(1000, 1), newIssues: [] }).status,
    ).toBe('healthy');
  });

  it('flags errors when the previous version had none', () => {
    expect(verdict({ current: stats(100, 10), previous: stats(1000, 0), newIssues: [] })).toEqual({
      status: 'flagged',
      ratio: null,
    });
  });
});

describe('checkpoints', () => {
  it('posts a 24-hour and a 48-hour check once each', () => {
    expect(checkpointFor(10, new Set())).toBe('update');
    expect(checkpointFor(25, new Set())).toBe('halfway');
    expect(checkpointFor(37, new Set(['halfway']))).toBe('update');
    expect(checkpointFor(49, new Set(['halfway']))).toBe('final');
    expect(checkpointFor(60, new Set(['final']))).toBeNull();
  });

  it('reads posted checkpoints from comments', () => {
    expect(postedCheckpoints([`${checkpointMarker('halfway')}\nbody`, 'hello'])).toEqual(
      new Set(['halfway']),
    );
  });
});

describe('renderReport', () => {
  it('shows the table, the share on the new version and new errors', () => {
    const comparison = {
      current: { users: 100, errors: 20, crashes: 1 },
      previous: { users: 300, errors: 30, crashes: 0 },
      newIssues: [{ id: 'abc', title: 'TypeError: boom', count: 7 }],
    };
    const text = renderReport(store, comparison, verdict(comparison), 30.5, 'https://run');
    expect(text).toContain('**Flagged: App Store 2.1.1 has 2.0× the errors per user');
    expect(text).toContain('30 hours since release. 25% of these users are on the new version.');
    expect(text).toContain('| 2.1.1 | 100 | 20 | 1 | 20.0 |');
    expect(text).toContain('| 2.1.0 | 300 | 30 | 0 | 10.0 |');
    expect(text).toContain(
      '- [TypeError: boom](https://us.posthog.com/project/193923/error_tracking/abc) (7)',
    );
    expect(text).toContain('- Run: https://run');
  });
});

describe('self-hosted updates', () => {
  const summary = {
    channel: 'production',
    runtimeVersion: '2.3.0',
    platform: 'ios',
    kind: 'update',
    id: 'd4bb5a71-b679-49de-880b-02f9df4df6a4',
    createdAt: '2026-12-20T05:18:51.297Z',
    message: 'fix: menu crash\nmore detail',
  };

  it('reads the production channel summary as an OTA release', () => {
    expect(selfHostedRelease(summary)).toEqual({
      kind: 'ota',
      source: 'self',
      version: '2.3.0',
      group: summary.id,
      updateId: summary.id,
      message: 'fix: menu crash',
      releasedAt: summary.createdAt,
    });
  });

  it('skips rollbacks, other platforms and missing channels', () => {
    expect(selfHostedRelease({ ...summary, kind: 'rollback' })).toBeNull();
    expect(selfHostedRelease({ ...summary, platform: 'android' })).toBeNull();
    expect(selfHostedRelease(null)).toBeNull();
  });

  it('counts people per cohort from PostHog', () => {
    const release = selfHostedRelease(summary);
    if (!release) throw new Error('expected a release');
    expect(usersQuery(release)).toContain(
      "properties.update_id = 'd4bb5a71-b679-49de-880b-02f9df4df6a4'",
    );
    expect(usersQuery(store)).toContain("properties.$app_version in ('2.1.1', '2.1.0')");
    expect(
      parseUsers({
        results: [
          ['current', 120],
          ['previous', '900'],
        ],
      }),
    ).toEqual({ current: 120, previous: 900 });
    expect(parseUsers({})).toEqual({ current: 0, previous: 0 });
  });

  it('keeps only real version numbers from PostHog', () => {
    expect(parseVersions({ results: [['2.2.0'], ['2.3.0'], [null], ['dev']] })).toEqual([
      '2.2.0',
      '2.3.0',
    ]);
  });
});
