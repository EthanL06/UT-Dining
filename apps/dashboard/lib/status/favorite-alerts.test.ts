import { describe, expect, it } from 'vitest';
import { checkFavoriteAlerts, type FavoriteAlertRun } from './favorite-alerts';

const run = (overrides: Partial<FavoriteAlertRun> = {}): FavoriteAlertRun => ({
  ran_at: '2026-12-03T14:05:00Z',
  alert_date: '2026-12-03',
  devices: 12,
  accepted: 12,
  rejected: 0,
  failed_batches: 0,
  removed_tokens: 0,
  errors: [],
  ...overrides,
});

const at = (iso: string) => new Date(iso);
const morning = at('2026-12-03T16:00:00Z');

describe('checkFavoriteAlerts', () => {
  it('is unknown before the first run and when the function is missing', () => {
    expect(checkFavoriteAlerts({ latest: null }, morning).state).toBe('No runs yet');
    expect(checkFavoriteAlerts(null, morning).health).toBe('unknown');
  });

  it('is operational after a clean run today', () => {
    expect(checkFavoriteAlerts({ latest: run() }, morning)).toEqual({
      health: 'operational',
      state: 'Sent',
      detail: 'Sent to 12 phones of 12 for 2026-12-03.',
    });
  });

  it('is an outage when a batch failed and degraded when Expo reported errors', () => {
    const failed = run({ failed_batches: 1, accepted: 0, errors: ['Expo push 500'] });
    expect(checkFavoriteAlerts({ latest: failed }, morning)).toEqual({
      health: 'outage',
      state: 'Failed',
      detail: 'Expo push 500. Sent to 0 phones of 12.',
    });
    const partial = run({ accepted: 11, errors: ['MessageRateExceeded'] });
    expect(checkFavoriteAlerts({ latest: partial }, morning).health).toBe('degraded');
  });

  it('flags a missing run only after 9:15 AM Central', () => {
    const yesterday = { latest: run({ alert_date: '2026-12-02' }) };
    expect(checkFavoriteAlerts(yesterday, at('2026-12-03T14:30:00Z')).health).toBe('operational');
    expect(checkFavoriteAlerts(yesterday, at('2026-12-03T15:30:00Z'))).toEqual({
      health: 'degraded',
      state: 'No run today',
      detail: 'The 8 AM run did not happen. Last run was for 2026-12-02.',
    });
  });
});
