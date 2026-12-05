import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Metric } from './alert-rules.ts';
import {
  compareVersions,
  type Digest,
  digestTitle,
  parseDigestData,
  renderDigest,
  trend,
  weekRange,
} from './digest-rules.ts';

const metric: Metric = {
  key: 'posthog-events',
  service: 'PostHog',
  name: 'events',
  used: 300_000,
  limit: 1_000_000,
  unit: 'count',
  period: 'this billing period',
  link: '',
  advice: '',
};

const base: Digest = {
  weekStart: '2026-11-30',
  weekEnd: '2026-12-06',
  versions: {
    status: 'ready',
    value: [
      { version: '2.1.0', users: 900 },
      { version: '2.0.0', users: 300 },
      { version: '1.9.2', users: 50 },
    ],
  },
  latestVersion: '2.1.0',
  metrics: [metric],
  failedRuns: {
    status: 'ready',
    value: [{ workflow: 'Scrape menus', count: 2, lastUrl: 'https://x' }],
  },
  alertIssues: {
    status: 'ready',
    value: [
      { number: 400, title: 'Supabase egress is at 92% of the free plan', state: 'open', url: '' },
    ],
  },
  slowQueries: { status: 'unavailable', reason: 'add SUPABASE_ACCESS_TOKEN' },
  advisories: {
    status: 'ready',
    value: [
      {
        name: 'unindexed_foreign_keys',
        level: 'WARN',
        title: 'Unindexed foreign keys',
        detail: 'data_reports',
      },
      {
        name: 'auth_leaked_password_protection',
        level: 'WARN',
        title: 'Leaked password protection',
        detail: 'off',
      },
    ],
  },
  workers: { status: 'ready', value: [{ script: 'ut-dining-website', requests: 2000, errors: 4 }] },
  previous: {
    week: '2026-11-23',
    metrics: { 'posthog-events': 200_000 },
    advisories: ['auth_leaked_password_protection:off'],
  },
};

describe('weekRange', () => {
  it('is the Monday to Sunday before the run, in UTC', () => {
    assert.deepEqual(weekRange(new Date('2026-12-07T13:00:00Z')), {
      start: '2026-11-30',
      end: '2026-12-06',
    });
    assert.deepEqual(weekRange(new Date('2026-12-13T23:00:00Z')), {
      start: '2026-11-30',
      end: '2026-12-06',
    });
    assert.equal(digestTitle('2026-11-30', '2026-12-06'), 'Weekly health: Nov 30 to Dec 6');
  });
});

describe('renderDigest', () => {
  const body = renderDigest(base, 'https://run');

  it('counts people on older versions', () => {
    assert.match(
      body,
      /1,250 people opened the app\. 350 \(28%\) are still on a version older than 2\.1\.0\./,
    );
  });

  it('shows the usage trend against last week', () => {
    assert.match(
      body,
      /\| PostHog events \| 300,000 of 1,000,000 \(30%\) \| up 50% from last week \|/,
    );
  });

  it('lists only advisor warnings that are new since last week', () => {
    assert.match(body, /1 new Supabase advisor warning\. 2 advisor warnings in total\./);
    assert.doesNotMatch(body, /Leaked password protection/);
  });

  it('says why a section is missing', () => {
    assert.match(body, /_Not available: add SUPABASE_ACCESS_TOKEN\._/);
  });

  it('round-trips its data for next week', () => {
    const data = parseDigestData(body);
    assert.deepEqual(data?.metrics, { 'posthog-events': 300_000 });
    assert.equal(data?.advisories.length, 2);
    assert.equal(parseDigestData('no data here'), null);
  });

  it('keeps last week advisories when the advisor could not be read', () => {
    const data = parseDigestData(
      renderDigest({ ...base, advisories: { status: 'unavailable', reason: 'x' } }, ''),
    );
    assert.deepEqual(data?.advisories, ['auth_leaked_password_protection:off']);
  });
});

describe('helpers', () => {
  it('compares versions numerically', () => {
    assert.ok(compareVersions('2.10.0', '2.9.9') > 0);
    assert.equal(compareVersions('2.1', '2.1.0'), 0);
  });

  it('describes a trend', () => {
    assert.equal(trend(5, undefined), 'new this week');
    assert.equal(trend(5, 5), 'same as last week');
    assert.equal(trend(4, 5), 'down 20% from last week');
  });
});
