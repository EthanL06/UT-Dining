import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { count, notice, resetSyncState, restoreSyncGlobals, state, sync } from './syncHarness';

vi.mock('~/utils/supabase', async () => (await import('./syncHarness')).supabaseModule);
vi.mock('~/utils/backend', () => ({ menuFilesSite: () => 'https://menus.test' }));
vi.mock('~/utils/log', () => ({ log: { debug: () => {}, warn: () => {}, error: () => {} } }));
vi.mock('~/drizzle/migrations', () => ({ default: { journal: { entries: [{}, {}] } } }));
vi.mock('./connection', async () => (await import('./syncHarness')).connectionModule);

beforeEach(resetSyncState);
afterEach(restoreSyncGlobals);

describe('table versions', () => {
  it('downloads no table when no version changed', async () => {
    const first = await sync();
    state.tableRequests = [];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(false);
    expect(state.tableRequests).toEqual([]);
  });

  it('downloads only the inbox when a notification is sent', async () => {
    const first = await sync();
    state.tableRequests = [];
    state.remote.notifications = [notice('welcome'), notice('finals')];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(true);
    expect(state.tableRequests.sort()).toEqual(['notification_types', 'notifications']);
    expect(count('notifications')).toBe(2);
    expect(second.tables.places).toBe(first.tables.places);
  });

  it('downloads every table and compares on the phone when versions are missing', async () => {
    state.tableVersions = 'missing';
    const first = await sync();
    expect(count('location')).toBe(2);
    expect(first.tables.places).toMatch(/^2:/);

    state.tableRequests = [];
    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(false);
    expect(state.tableRequests).toContain('location');
  });

  it('downloads everything once after versions come back', async () => {
    state.tableVersions = 'missing';
    const first = await sync();
    state.tableVersions = 'served';
    state.tableRequests = [];

    const second = await sync(first.versions, first.tables);
    state.tableRequests = [];
    const third = await sync(second.versions, second.tables);

    expect(second.changed).toBe(true);
    expect(third.changed).toBe(false);
    expect(state.tableRequests).toEqual([]);
  });
});
