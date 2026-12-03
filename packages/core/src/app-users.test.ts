import { describe, expect, it } from 'vitest';
import {
  type AppUsers,
  appUsersNotice,
  formatPercentShare,
  formatUsers,
  platformName,
  versionShares,
} from './app-users.ts';

const ready = (month: number): AppUsers => ({
  status: 'ready',
  checkedAt: '2026-12-03T01:15:00.000Z',
  users: { day: month, week: month, month },
  versions: [],
  updates: [],
  daily: [],
  launches: { status: 'waiting' },
});

describe('versionShares', () => {
  it('sorts versions newest first and gives each its share of the span', () => {
    expect(
      versionShares(
        [
          { version: '1.2.2', day: 0, week: 10, month: 40 },
          { version: '2.0.0', day: 900, week: 990, month: 1000 },
          { version: '1.10.0', day: 100, week: 0, month: 0 },
        ],
        'week',
      ),
    ).toEqual([
      { version: '2.0.0', users: 990, percent: 99 },
      { version: '1.2.2', users: 10, percent: 1 },
    ]);
  });

  it('returns nothing when nobody used the app in the span', () => {
    expect(versionShares([{ version: '2.0.0', day: 0, week: 0, month: 0 }], 'day')).toEqual([]);
  });
});

describe('formatting', () => {
  it('formats counts and shares', () => {
    expect(formatUsers(1059)).toBe('1,059');
    expect(formatPercentShare(99.4)).toBe('99%');
    expect(formatPercentShare(0.6)).toBe('0.6%');
    expect(formatPercentShare(3)).toBe('3%');
  });

  it('names platforms the way people say them', () => {
    expect(platformName('ios')).toBe('iPhone and iPad');
    expect(platformName('Android')).toBe('Android');
    expect(platformName('web')).toBe('web');
  });
});

describe('appUsersNotice', () => {
  it('asks for the missing secret', () => {
    expect(appUsersNotice({ status: 'not_configured', missing: ['ADMIN_EXPO_TOKEN'] })).toEqual({
      kind: 'setup',
      text: 'Add ADMIN_EXPO_TOKEN to the admin-tools function secrets to see app users.',
    });
  });

  it('explains a failure', () => {
    expect(appUsersNotice({ status: 'failed', detail: 'Expo answered 500' }).kind).toBe('failed');
  });

  it('tells an empty month apart from data', () => {
    expect(appUsersNotice(ready(0)).kind).toBe('empty');
    expect(appUsersNotice(ready(5))).toEqual({ kind: 'none' });
  });
});
