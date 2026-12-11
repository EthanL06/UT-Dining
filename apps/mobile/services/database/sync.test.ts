import type { MenuDayVersions } from '@ut-dining/core';
import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as schema from './schema';
import {
  cachedFoods,
  connectionModule,
  count,
  hall,
  menuDay,
  notice,
  resetSyncState,
  restoreSyncGlobals,
  state,
  sync,
} from './syncHarness';

vi.mock('~/utils/supabase', async () => (await import('./syncHarness')).supabaseModule);
vi.mock('~/utils/backend', () => ({ menuFilesSite: () => 'https://menus.test' }));
vi.mock('~/utils/log', () => ({ log: { debug: () => {}, warn: () => {}, error: () => {} } }));
vi.mock('~/drizzle/migrations', () => ({ default: { journal: { entries: [{}, {}] } } }));
vi.mock('./connection', async () => (await import('./syncHarness')).connectionModule);

beforeEach(resetSyncState);
afterEach(restoreSyncGlobals);

const { downloadMenuDay, syncCacheWithSupabase } = await import('./sync');
const { getCachedMenuDatesForLocation, getLocationMenuData, getLocationMenusByDates } =
  await import('./menus');
const { getLocationDetails } = await import('./locations');
const { buildLocationDayMenusFromTree } = await import('./menuDayHydrate');

describe('syncCacheWithSupabase', () => {
  it('fills an empty cache with the places and every menu day', async () => {
    const result = await sync();

    expect(result.changed).toBe(true);
    expect(count('location')).toBe(2);
    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(count('nutrition')).toBe(4);
    expect(count('allergens')).toBe(4);
    expect([...result.cachedDates].sort()).toEqual(['2026-12-03', '2026-12-04']);
    expect(Object.keys(result.versions).sort()).toEqual(['2026-12-03', '2026-12-04']);
    expect(result.tables.places).toMatch(/^2:/);
  });

  it('downloads at most two menu days at once and keeps every day', async () => {
    state.remote.menus = ['03', '04', '05', '06', '07'].map((day) =>
      menuDay(`2026-12-${day}`, 'j2', [`Dish ${day}`]),
    );

    const result = await sync();

    expect(state.maxMenuDaysInFlight).toBe(2);
    expect([...result.cachedDates].sort()).toEqual([
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ]);
    expect(cachedFoods('2026-12-07')).toEqual(['Dish 07']);
  });

  it('keeps the JSON and boolean columns readable', async () => {
    await sync();

    const place = state.sqlite
      .prepare('SELECT regular_service_hours, force_close FROM location WHERE id = ?')
      .get('j2') as { regular_service_hours: string; force_close: number };
    expect(JSON.parse(place.regular_service_hours)).toEqual({});
    expect(place.force_close).toBe(0);
  });

  it('downloads nothing when no version changed', async () => {
    const first = await sync();
    state.menuDayRequests = [];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(false);
    expect(second.cacheChanges).toBe(0);
    expect(state.menuDayRequests).toEqual([]);
    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
  });

  it('replaces only the day whose menu changed', async () => {
    const first = await sync();
    state.menuDayRequests = [];
    state.remote.menus = [
      menuDay('2026-12-03', 'j2', ['Burgers'], 'v2'),
      ...state.remote.menus.filter((item) => item.date !== '2026-12-03'),
    ];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(true);
    expect(state.menuDayRequests).toEqual(['2026-12-03']);
    expect(cachedFoods('2026-12-03')).toEqual(['Burgers']);
    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(count('nutrition')).toBe(3);
  });

  it('removes a day that is no longer on the server', async () => {
    const first = await sync();
    state.remote.menus = state.remote.menus.filter((item) => item.date !== '2026-12-03');

    const second = await sync(first.versions, first.tables);

    expect(cachedFoods('2026-12-03')).toEqual([]);
    expect(Object.keys(second.versions)).toEqual(['2026-12-04']);
    expect(second.cachedDates).toEqual(['2026-12-04']);
  });

  it('keeps the days it already wrote when a later day fails', async () => {
    state.remote.failDates = new Set(['2026-12-04']);
    let versions: MenuDayVersions = {};

    await expect(
      syncCacheWithSupabase({
        force: false,
        syncedVersions: {},
        syncedTableVersions: {},
        keep: () => [],
        onCachedDates: () => {},
        onVersionsChange: (next) => {
          versions = next;
        },
        onTableVersionsChange: () => {},
        onCacheChange: () => {},
      }),
    ).rejects.toThrow('timeout for 2026-12-04');

    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
    expect(cachedFoods('2026-12-04')).toEqual([]);
    expect(Object.keys(versions)).toEqual(['2026-12-03']);
  });

  it('refuses an empty list of places and leaves the cache alone', async () => {
    const first = await sync();
    state.remote.location = [];

    await expect(sync(first.versions, {})).rejects.toThrow('Supabase returned no locations');

    expect(count('location')).toBe(2);
    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
  });

  it('keeps updating menus and the saved notifications when they fail to load', async () => {
    const first = await sync();
    state.remote.failTables = new Set(['notifications', 'app_information']);
    state.remote.location = [...state.remote.location, hall('kins', 'Kins Dining')];
    state.remote.menus = [...state.remote.menus, menuDay('2026-12-05', 'kins', ['Soup'])];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(true);
    expect(count('location')).toBe(3);
    expect(cachedFoods('2026-12-05')).toEqual(['Soup']);
    expect(count('notifications')).toBe(1);
    expect(second.tables).not.toBe(first.tables);

    state.remote.failTables = new Set();
    state.remote.notifications = [notice('welcome'), notice('finals')];
    await sync(second.versions, second.tables);

    expect(count('notifications')).toBe(2);
  });

  it('still fails when the places fail to load', async () => {
    state.remote.failTables = new Set(['location_type']);

    await expect(sync()).rejects.toThrow('location_type unavailable');
  });

  it('skips the optional tables when asked, keeping the saved copy', async () => {
    const first = await sync();
    state.remote.notifications = [];

    await sync(first.versions, first.tables, true);

    expect(count('notifications')).toBe(1);
  });

  it('rewrites the places when the cache lost them', async () => {
    const first = await sync();
    state.sqlite.exec('DELETE FROM location');

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(true);
    expect(count('location')).toBe(2);
  });
});

describe('menu files', () => {
  it('fills the cache from the menu files without asking Supabase for menus', async () => {
    state.files = 'served';

    const result = await sync();

    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(state.menuDayRequests).toEqual([]);
    expect(state.fileRequests).toEqual([
      '/api/menus/v1/calendar.json',
      '/api/menus/v1/days/2026-12-03.json',
      '/api/menus/v1/days/2026-12-04.json',
    ]);
    expect(Object.keys(result.versions).sort()).toEqual(['2026-12-03', '2026-12-04']);
  });

  it('uses the same versions as Supabase, so switching sources downloads nothing', async () => {
    state.files = 'served';
    const first = await sync();
    state.files = 'offline';
    state.menuDayRequests = [];

    const second = await sync(first.versions, first.tables);

    expect(second.changed).toBe(false);
    expect(state.menuDayRequests).toEqual([]);
  });

  it('falls back to Supabase when the files are offline', async () => {
    state.files = 'offline';

    await sync();

    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(state.menuDayRequests.sort()).toEqual(['2026-12-03', '2026-12-04']);
  });

  it('downloads one older day from its file', async () => {
    state.files = 'served';

    await downloadMenuDay('2026-12-04');

    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(state.menuDayRequests).toEqual([]);
  });
});

describe('downloadMenuDay', () => {
  it('writes one day without touching the others', async () => {
    await downloadMenuDay('2026-12-04');

    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(cachedFoods('2026-12-03')).toEqual([]);
  });

  it('replaces a day that is already cached', async () => {
    await downloadMenuDay('2026-12-04');
    await downloadMenuDay('2026-12-04');

    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(count('food_item')).toBe(2);
  });

  it('still saves the day when showing it on screen fails', async () => {
    await downloadMenuDay('2026-12-04', () => {
      throw new Error('screen update failed');
    });

    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
  });
});

describe('getLocationMenuData', () => {
  const db = () => connectionModule.writerDb as unknown as ExpoSQLiteDatabase<typeof schema>;

  it('returns location metadata and deduplicates dishes in order', async () => {
    state.remote.menus = [menuDay('2026-12-03', 'j2', ['Pasta', 'Tacos', 'Pasta', 'Salad'])];
    await sync();

    const data = await getLocationMenuData(db(), 'J2 Dining', 'Lunch', '2026-12-03');

    expect(data?.id).toBe('j2');
    expect(data?.type).toBe('Dining Hall');
    expect(data?.menus[0]?.menu_categories[0]?.category_title).toBe('Entrees');
    expect(data?.menus[0]?.menu_categories[0]?.food_items.map((item) => item.name)).toEqual([
      'Pasta',
      'Tacos',
      'Salad',
    ]);
  });

  it('returns an empty shell when the menu is missing for that date', async () => {
    await sync();

    const data = await getLocationMenuData(db(), 'J2 Dining', 'Dinner', '2026-12-03');

    expect(data?.id).toBe('');
    expect(data?.menus[0]?.menu_categories).toEqual([]);
  });

  it('bulk-loads dates identically to single-day queries and lists cached dates', async () => {
    await sync();

    const cachedDates = await getCachedMenuDatesForLocation(db(), 'j2');
    expect(cachedDates.sort()).toEqual(['2026-12-03', '2026-12-04']);

    const bulk = await getLocationMenusByDates(db(), 'J2 Dining', ['2026-12-03', '2026-12-04']);
    const single03 = await getLocationMenuData(db(), 'J2 Dining', 'Lunch', '2026-12-03');
    const single04 = await getLocationMenuData(db(), 'J2 Dining', 'Lunch', '2026-12-04');

    expect(bulk.get('2026-12-03')?.names).toEqual(['Lunch']);
    expect(bulk.get('2026-12-03')?.menus.get('Lunch')).toEqual(single03);
    expect(bulk.get('2026-12-04')?.menus.get('Lunch')).toEqual(single04);
  });

  it('hydrates downloaded day trees identically to SQLite and deduplicates in-flight fetches', async () => {
    await sync();
    const place = await getLocationDetails(db(), 'J2 Dining');
    expect(place).not.toBeNull();
    if (!place) return;

    state.menuDayRequests = [];
    const hydrated: ReturnType<typeof buildLocationDayMenusFromTree>[] = [];

    await Promise.all([
      downloadMenuDay('2026-12-04', (tree) => {
        hydrated.push(buildLocationDayMenusFromTree(place, 'J2 Dining', tree));
      }),
      downloadMenuDay('2026-12-04', (tree) => {
        hydrated.push(buildLocationDayMenusFromTree(place, 'J2 Dining', tree));
      }),
    ]);

    expect(state.menuDayRequests).toEqual(['2026-12-04']);
    const sqlData = await getLocationMenuData(db(), 'J2 Dining', 'Lunch', '2026-12-04');
    expect(hydrated).toHaveLength(2);
    expect(hydrated[0]?.names).toEqual(['Lunch']);
    expect(hydrated[0]?.menus.get('Lunch')).toEqual(sqlData);
    expect(hydrated[1]?.menus.get('Lunch')).toEqual(sqlData);
  });
});
