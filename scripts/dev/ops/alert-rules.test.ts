import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type Check,
  findSpike,
  formatAmount,
  issueKey,
  keyMarker,
  type Metric,
  noteMarker,
  planIssue,
  readerCheck,
  usageCheck,
} from './alert-rules.ts';
import {
  edgeCheck,
  missedTimerSlots,
  pushCheck,
  scrapeChecks,
  type WorkflowRun,
} from './failure-checks.ts';
import { countByDay } from './usage-hosting.ts';
import { easMetrics, posthogPeriodStart } from './usage-sources.ts';
import { apiRequestsByDay, egressCheck, estimateDayBytes } from './usage-supabase.ts';

const RUN = 'https://github.com/EthanL06/UT-Dining/actions/runs/1';

const egress = (used: number, daily?: Metric['daily']): Metric => ({
  key: 'supabase-egress',
  service: 'Supabase',
  name: 'egress',
  used,
  limit: 5,
  unit: 'gb',
  period: 'this billing cycle',
  periodStart: '2026-11-21',
  resetsAt: '2026-12-21T00:00:00.000Z',
  daily,
  link: 'https://supabase.com/dashboard',
  advice: 'Find the big downloads.',
});

const week = (values: number[], last: string) =>
  values.map((value, index) => {
    const day = new Date(
      Date.parse(`${last}T00:00:00Z`) - (values.length - 1 - index) * 86_400_000,
    );
    return { date: day.toISOString().slice(0, 10), value };
  });

const firing = (check: Check) => {
  assert.equal(check.state, 'firing');
  return check as Extract<Check, { state: 'firing' }>;
};

describe('usageCheck', () => {
  it('stays clear under 70%', () => {
    assert.equal(usageCheck(egress(3), '2026-12-05', false).state, 'clear');
  });

  it('fires at 70% with a warn note', () => {
    const check = firing(usageCheck(egress(3.6), '2026-12-05', false));
    assert.equal(check.title, 'Supabase egress is at 72% of the free plan');
    assert.deepEqual(
      check.notes.map((note) => note.id),
      ['warn-2026-11-21'],
    );
  });

  it('adds a critical note at 90%', () => {
    const check = firing(usageCheck(egress(4.86), '2026-12-05', true));
    assert.deepEqual(
      check.notes.map((note) => note.id),
      ['warn-2026-11-21', 'critical-2026-11-21'],
    );
  });

  it('holds an open issue between 60% and 70% so it does not flap', () => {
    assert.equal(usageCheck(egress(3.2), '2026-12-05', true).state, 'hold');
    assert.equal(usageCheck(egress(2.9), '2026-12-05', true).state, 'clear');
  });

  it('fires on a spike even under 70%', () => {
    const daily = week([0.1, 0.12, 0.1, 0.15, 0.1, 0.12, 0.1, 1.3, 0.2], '2026-12-05');
    const check = firing(usageCheck(egress(1.5, daily), '2026-12-05', false));
    assert.match(check.title, /jumped to 11\.\dx its usual day/);
    assert.deepEqual(
      check.notes.map((note) => note.id),
      ['spike-2026-12-04'],
    );
  });
});

describe('findSpike', () => {
  it('ignores today, which is still partial', () => {
    assert.equal(findSpike(week([1, 1, 1, 1, 1, 1, 1, 1, 50], '2026-12-05'), '2026-12-05'), null);
  });

  it('needs at least four days of history', () => {
    assert.equal(findSpike(week([1, 1, 1, 10], '2026-12-04'), '2026-12-05'), null);
  });

  it('needs more than 3x the average', () => {
    assert.equal(findSpike(week([1, 1, 1, 1, 1, 3], '2026-12-04'), '2026-12-05'), null);
    assert.equal(findSpike(week([1, 1, 1, 1, 1, 3.5], '2026-12-04'), '2026-12-05')?.ratio, 3.5);
  });
});

describe('planIssue', () => {
  const check = firing(usageCheck(egress(4.86), '2026-12-05', false));

  it('opens an issue with markers for the key and every note', () => {
    const [action] = planIssue(check, null, RUN);
    assert.equal(action?.kind, 'open');
    const body = action?.kind === 'open' ? action.body : '';
    assert.equal(issueKey(body), 'supabase-egress');
    assert.ok(body.includes(noteMarker('supabase-egress', 'critical-2026-11-21')));
  });

  it('comments only the notes the issue has not seen', () => {
    const open = {
      number: 7,
      body: `x\n${keyMarker('supabase-egress')}\n${noteMarker('supabase-egress', 'warn-2026-11-21')}`,
      comments: [],
    };
    const actions = planIssue(check, open, RUN);
    assert.equal(actions.length, 1);
    assert.equal(actions[0]?.kind, 'comment');
    const again = planIssue(
      check,
      { ...open, comments: [actions[0]?.kind === 'comment' ? actions[0].body : ''] },
      RUN,
    );
    assert.deepEqual(again, []);
  });

  it('closes an open issue once clear, and does nothing without one', () => {
    const clear: Check = { key: 'supabase-egress', state: 'clear', summary: 'Back to 10%.' };
    assert.equal(planIssue(clear, { number: 7, body: '', comments: [] }, RUN)[0]?.kind, 'close');
    assert.deepEqual(planIssue(clear, null, RUN), []);
  });
});

describe('readerCheck', () => {
  it('fires with the failing sources and clears when none fail', () => {
    const check = firing(
      readerCheck([{ source: 'PostHog usage', detail: 'HTTP 401' }], '2026-12-05'),
    );
    assert.match(check.body, /PostHog usage: HTTP 401/);
    assert.equal(readerCheck([], '2026-12-05').state, 'clear');
  });
});

describe('formatAmount', () => {
  it('formats each unit', () => {
    assert.equal(formatAmount(4.864, 'gb'), '4.86 GB');
    assert.equal(formatAmount(311 * 1024 ** 2, 'bytes'), '311 MB');
    assert.equal(formatAmount(1234567, 'count'), '1,234,567');
  });
});

const run = (created: string, event: string, title = 'Scrape menus'): WorkflowRun => ({
  id: Date.parse(created),
  event,
  display_title: title,
  created_at: created,
  conclusion: 'success',
  html_url: 'https://github.com',
});

describe('scrape checks', () => {
  const now = new Date('2026-12-05T16:30:00Z');

  it('finds a timer slot with no dispatched run', () => {
    const runs = [
      run('2026-12-05T15:17:40Z', 'schedule'),
      run('2026-12-05T07:11:02Z', 'workflow_dispatch'),
    ];
    const missed = missedTimerSlots(runs, now);
    assert.deepEqual(
      missed.map((slot) => slot.toISOString()),
      ['2026-12-05T15:25:00.000Z'],
    );
  });

  it('ignores slots that are too recent and location-only scrapes', () => {
    const early = new Date('2026-12-05T15:50:00Z');
    const runs = [
      run('2026-12-04T15:25:30Z', 'workflow_dispatch'),
      run('2026-12-05T07:10:20Z', 'workflow_dispatch', 'Scrape J2 Dining'),
    ];
    assert.deepEqual(
      missedTimerSlots(runs, early).map((slot) => slot.toISOString()),
      ['2026-12-05T07:10:00.000Z'],
    );
  });

  it('fires scrape-missing when nothing started in 17 hours', () => {
    const [missing] = scrapeChecks([run('2026-12-04T15:25:30Z', 'workflow_dispatch')], now, []);
    assert.equal(missing?.state, 'firing');
    const [fine] = scrapeChecks([run('2026-12-05T07:10:30Z', 'workflow_dispatch')], now, []);
    assert.equal(fine?.state, 'clear');
  });
});

describe('edgeCheck', () => {
  it('fires above the 5xx threshold or on many error logs', () => {
    assert.equal(
      edgeCheck([{ name: 'admin-tools', calls: 400, serverErrors: 3, errorLogs: 0 }], '2026-12-05')
        .state,
      'clear',
    );
    assert.equal(
      edgeCheck([{ name: 'admin-tools', calls: 100, serverErrors: 3, errorLogs: 0 }], '2026-12-05')
        .state,
      'firing',
    );
    assert.equal(
      edgeCheck(
        [{ name: 'manual-push-notification', calls: 1, serverErrors: 0, errorLogs: 5 }],
        '2026-12-05',
      ).state,
      'firing',
    );
  });
});

describe('pushCheck', () => {
  it('fires on failed batches or Expo errors, one note per run', () => {
    const check = firing(
      pushCheck([
        {
          id: 1,
          ran_at: '2026-12-05T14:00:00Z',
          devices: 40,
          accepted: 30,
          rejected: 10,
          failed_batches: 1,
          errors: [],
        },
        {
          id: 2,
          ran_at: '2026-12-04T14:00:00Z',
          devices: 40,
          accepted: 40,
          rejected: 0,
          failed_batches: 0,
          errors: [],
        },
      ]),
    );
    assert.deepEqual(
      check.notes.map((note) => note.id),
      ['run-1'],
    );
  });
});

describe('usage readers', () => {
  it('starts the PostHog period on the 5th at 23:14 UTC', () => {
    assert.equal(
      posthogPeriodStart(new Date('2026-12-05T04:00:00Z')).toISOString(),
      '2026-11-05T23:14:00.000Z',
    );
    assert.equal(
      posthogPeriodStart(new Date('2026-12-06T00:00:00Z')).toISOString(),
      '2026-12-05T23:14:00.000Z',
    );
    assert.equal(
      posthogPeriodStart(new Date('2027-01-02T00:00:00Z')).toISOString(),
      '2026-12-05T23:14:00.000Z',
    );
  });

  it('counts timestamps per UTC day, keeping empty days', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    assert.deepEqual(
      countByDay([Date.parse('2026-12-05T01:00:00Z'), Date.parse('2026-12-03T23:00:00Z')], 3, now),
      [
        { date: '2026-12-03', value: 1 },
        { date: '2026-12-04', value: 0 },
        { date: '2026-12-05', value: 1 },
      ],
    );
  });

  it('reads EAS builds and update users, with overage', () => {
    const metrics = easMetrics({
      account: {
        billingPeriod: { start: '2026-12-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z' },
      },
      builds: { ios: { plan: { used: 10, limit: 15 } } },
      updates: {
        uniqueUpdaters: { plan: { used: 1000, limit: 1000 }, overage: { count: 725 } },
        overageCostCents: 362,
      },
    });
    assert.deepEqual(
      metrics.map((metric) => [metric.key, metric.used, metric.limit]),
      [
        ['eas-ios-builds', 10, 15],
        ['eas-update-users', 1725, 1000],
      ],
    );
    assert.match(metrics[1]?.extra?.[0] ?? '', /\$3\.62/);
  });
});

describe('Supabase readers', () => {
  it('sums API requests per day across services', () => {
    assert.deepEqual(
      apiRequestsByDay([
        {
          timestamp: '2026-12-04T00:00:00Z',
          total_rest_requests: 10,
          total_auth_requests: 2,
          total_storage_requests: 0,
          total_realtime_requests: 1,
        },
        {
          timestamp: '2026-12-04T12:00:00Z',
          total_rest_requests: 5,
          total_auth_requests: 0,
          total_storage_requests: 0,
          total_realtime_requests: 0,
        },
        {
          timestamp: '2026-12-03T00:00:00Z',
          total_rest_requests: 1,
          total_auth_requests: 0,
          total_storage_requests: 0,
          total_realtime_requests: 0,
        },
      ]),
      [
        { date: '2026-12-03', value: 1 },
        { date: '2026-12-04', value: 18 },
      ],
    );
  });

  it('fires when a day of egress paces past 5 GB a cycle, scaling for unsized responses', () => {
    const gb = 1024 ** 3;
    assert.equal(estimateDayBytes({ requests: 100, unknown: 50, bytes: 0.1 * gb }), 0.2 * gb);
    const fast = firing(
      egressCheck({ requests: 5000, unknown: 0, bytes: 1.3 * gb }, '2026-12-05', false),
    );
    assert.equal(fast.title, 'Supabase egress is on pace for 780% of the free plan');
    assert.equal(
      egressCheck({ requests: 100, unknown: 0, bytes: 0.15 * gb }, '2026-12-05', true).state,
      'hold',
    );
    assert.equal(
      egressCheck({ requests: 100, unknown: 0, bytes: 0.1 * gb }, '2026-12-05', true).state,
      'clear',
    );
  });

  it('only fires a request metric with no limit on a spike', () => {
    const requests: Metric = {
      ...egress(500),
      key: 'supabase-requests',
      name: 'API requests',
      unit: 'count',
      limit: Number.POSITIVE_INFINITY,
      period: 'today so far (UTC)',
    };
    assert.equal(usageCheck(requests, '2026-12-05', false).state, 'clear');
    const spiking = { ...requests, daily: week([100, 110, 90, 100, 105, 400, 50], '2026-12-05') };
    assert.match(
      firing(usageCheck(spiking, '2026-12-05', false)).body,
      /^\*\*Supabase API requests:\*\* 500 today so far/,
    );
  });
});
