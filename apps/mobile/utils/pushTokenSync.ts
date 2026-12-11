export const PUSH_TOKEN_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type PushTokenSync = { token: string; syncedAt: number };

export const parsePushTokenSync = (raw: string | undefined): PushTokenSync | null => {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'token' in value &&
      'syncedAt' in value &&
      typeof value.token === 'string' &&
      typeof value.syncedAt === 'number'
    ) {
      return { token: value.token, syncedAt: value.syncedAt };
    }
    return null;
  } catch {
    return null;
  }
};

export const pushTokenSyncDue = (last: PushTokenSync | null, token: string, now: number) =>
  last === null ||
  last.token !== token ||
  now - last.syncedAt >= PUSH_TOKEN_SYNC_INTERVAL_MS ||
  now < last.syncedAt;
