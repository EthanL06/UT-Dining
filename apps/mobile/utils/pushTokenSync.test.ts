import { describe, expect, it } from 'vitest';
import { PUSH_TOKEN_SYNC_INTERVAL_MS, parsePushTokenSync, pushTokenSyncDue } from './pushTokenSync';

const now = Date.parse('2026-12-10T15:00:00-06:00');
const token = 'ExponentPushToken[abcdefghijk]';

describe('pushTokenSyncDue', () => {
  it('syncs when the phone has never synced', () => {
    expect(pushTokenSyncDue(null, token, now)).toBe(true);
  });

  it('syncs when the token changed', () => {
    expect(
      pushTokenSyncDue({ token: 'ExponentPushToken[other123456]', syncedAt: now }, token, now),
    ).toBe(true);
  });

  it('skips when the same token synced less than a day ago', () => {
    expect(pushTokenSyncDue({ token, syncedAt: now - 60_000 }, token, now)).toBe(false);
  });

  it('syncs again once a day has passed', () => {
    expect(
      pushTokenSyncDue({ token, syncedAt: now - PUSH_TOKEN_SYNC_INTERVAL_MS }, token, now),
    ).toBe(true);
  });

  it('syncs when the saved time is in the future', () => {
    expect(pushTokenSyncDue({ token, syncedAt: now + 60_000 }, token, now)).toBe(true);
  });
});

describe('parsePushTokenSync', () => {
  it('reads a saved sync', () => {
    expect(parsePushTokenSync(JSON.stringify({ token, syncedAt: now }))).toEqual({
      token,
      syncedAt: now,
    });
  });

  it('ignores missing or broken values', () => {
    expect(parsePushTokenSync(undefined)).toBeNull();
    expect(parsePushTokenSync('not json')).toBeNull();
    expect(parsePushTokenSync(JSON.stringify({ token }))).toBeNull();
  });
});
