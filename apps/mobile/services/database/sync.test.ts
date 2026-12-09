import { createRequire } from 'node:module';
import type { MenuDayVersions } from '@ut-dining/core';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as schema from './schema';

const { DatabaseSync } = await import('node:sqlite');

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };

const state = vi.hoisted(() => ({
  files: 'missing' as 'missing' | 'served' | 'offline',
  fileRequests: [] as string[],
  sqlite: null as unknown as import('node:sqlite').DatabaseSync,
  remote: {
    location: [] as Record<string, unknown>[],
    menus: [] as Record<string, unknown>[],
    failDates: new Set<string>(),
    failTables: new Set<string>(),
    notifications: [] as Record<string, unknown>[],
  },
  menuDayRequests: [] as string[],
}));

const toResult = (data: unknown, error: string | null = null): Result => ({
  data: error ? null : data,
  error: error ? { message: error } : null,
});

const sharedRows = (table: string) => {
  if (table === 'location') return state.remote.location;
  if (table === 'location_type') return [{ id: 'hall', name: 'Dining Hall' }];
  if (table === 'notification_types') return [{ id: 'news', name: 'News' }];
  if (table === 'notifications') return state.remote.notifications;
  return [];
};

const menuCalendar = () => {
  const byDate = new Map<string, Record<string, unknown>[]>();
  for (const item of state.remote.menus) {
    const date = String(item.date);
    byDate.set(date, [...(byDate.get(date) ?? []), item]);
  }
  return [...byDate].map(([date, items]) => ({
    date,
    version: items.map((item) => `${item.id}:${item.updated_at}`).join('|'),
    locations: [...new Set(items.map((item) => String(item.location_id)))],
  }));
};

const menuDayRows = (date: string) => state.remote.menus.filter((item) => item.date === date);

const query = (table: string) => ({
  select: () => ({
    order: async () =>
      state.remote.failTables.has(table)
        ? toResult(null, `${table} unavailable`)
        : toResult(sharedRows(table)),
  }),
});

vi.mock('~/utils/supabase', () => ({
  supabase: {
    from: (table: string) => query(table),
    rpc: async (name: string, args?: { arg_date: string }) => {
      if (name === 'get_menu_calendar') return toResult(menuCalendar());
      if (name !== 'get_menu_day' || !args) return toResult(null, `unknown function ${name}`);
      state.menuDayRequests.push(args.arg_date);
      if (state.remote.failDates.has(args.arg_date)) {
        return toResult(null, `timeout for ${args.arg_date}`);
      }
      return toResult(menuDayRows(args.arg_date));
    },
  },
}));

vi.mock('~/utils/backend', () => ({ menuFilesSite: () => 'https://menus.test' }));

const fileFetch = async (input: string) => {
  const path = new URL(input).pathname;
  state.fileRequests.push(path);
  if (state.files === 'offline') throw new Error('offline');
  if (state.files === 'missing') return new Response('Not found', { status: 404 });
  if (path === '/api/menus/v1/calendar.json') return Response.json(menuCalendar());
  const date = /\/days\/(\d{4}-\d{2}-\d{2})\.json$/.exec(path)?.[1];
  return date ? Response.json(menuDayRows(date)) : new Response('Not found', { status: 404 });
};

vi.mock('~/utils/log', () => ({ log: { debug: () => {}, warn: () => {}, error: () => {} } }));

vi.mock('~/drizzle/migrations', () => ({ default: { journal: { entries: [{}, {}] } } }));

vi.mock('./connection', () => {
  const run = (sql: string, params: unknown[]) =>
    state.sqlite.prepare(sql).run(...(params as (string | number | null)[]));
  const writerDb = Object.assign(
    drizzle(
      async (sql, params, method) => {
        const statement = state.sqlite.prepare(sql);
        const bound = params as (string | number | null)[];
        if (method === 'run') {
          statement.run(...bound);
          return { rows: [] };
        }
        const rows = statement.all(...bound).map((row) => Object.values(row as Row));
        return { rows: method === 'get' ? (rows[0] ?? []) : rows };
      },
      { schema },
    ),
    {
      $client: {
        withExclusiveTransactionAsync: async (
          task: (tx: { runAsync: typeof run }) => Promise<void>,
        ) => {
          state.sqlite.exec('BEGIN');
          try {
            await task({ runAsync: run });
            state.sqlite.exec('COMMIT');
          } catch (error) {
            state.sqlite.exec('ROLLBACK');
            throw error;
          }
        },
      },
    },
  );
  return { writerDb };
});

const { downloadMenuDay, syncCacheWithSupabase } = await import('./sync');

const { generateSQLiteDrizzleJson, generateSQLiteMigration } = createRequire(import.meta.url)(
  'drizzle-kit/api',
) as typeof import('drizzle-kit/api');

const schemaStatements = await generateSQLiteMigration(
  await generateSQLiteDrizzleJson({}),
  await generateSQLiteDrizzleJson(schema),
);

const sqlite = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
for (const statement of schemaStatements) sqlite.exec(statement);
const clearCacheSql = (
  sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[]
)
  .map((row) => `DELETE FROM "${row.name}";`)
  .join('');
state.sqlite = sqlite;

const hall = (id: string, name: string) => ({
  id,
  name,
  type_id: 'hall',
  regular_service_hours: {},
  methods_of_payment: [],
  meal_times: [],
  force_close: false,
  has_menus: true,
});

const notice = (id: string) => ({
  id,
  title: id,
  body: id,
  redirect_url: null,
  type: 'news',
  created_at: '2026-12-01T12:00:00Z',
  scheduled_at: null,
});

let nextId = 1;
const menuDay = (date: string, locationId: string, foods: string[], updatedAt = 'v1') => {
  const menuId = nextId++;
  const categoryId = nextId++;
  return {
    id: menuId,
    name: 'Lunch',
    location_id: locationId,
    date,
    updated_at: updatedAt,
    menu_category: [
      {
        id: categoryId,
        menu_id: menuId,
        title: 'Entrees',
        food_item: foods.map((name) => {
          const id = nextId++;
          return {
            id,
            name,
            link: null,
            menu_category_id: categoryId,
            nutrition_id: id,
            allergens_id: id,
            nutrition: { id, calories: '100', protein: '5' },
            allergens: { id, egg: true, vegan: false },
          };
        }),
      },
    ],
  };
};

const cachedFoods = (date: string) =>
  (
    state.sqlite
      .prepare(
        'SELECT f.name FROM food_item f JOIN menu_category c ON c.id = f.menu_category_id JOIN menu m ON m.id = c.menu_id WHERE m.date = ? ORDER BY f.name',
      )
      .all(date) as { name: string }[]
  ).map((row) => row.name);

const count = (table: string) =>
  (state.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

const sync = async (
  synced: MenuDayVersions = {},
  sharedVersion: string | null = null,
  skipOptionalTables = false,
) => {
  const calls = {
    versions: synced,
    shared: sharedVersion,
    cachedDates: [] as readonly string[],
    cacheChanges: 0,
  };
  const changed = await syncCacheWithSupabase({
    force: false,
    syncedVersions: synced,
    syncedSharedVersion: sharedVersion,
    syncedScoresVersion: null,
    keep: () => [],
    onCachedDates: (dates) => {
      calls.cachedDates = dates;
    },
    onVersionsChange: (versions) => {
      calls.versions = versions;
    },
    onSharedVersionChange: (version) => {
      calls.shared = version;
    },
    onScoresVersionChange: () => {},
    onCacheChange: () => {
      calls.cacheChanges++;
    },
    skipOptionalTables,
  });
  return { changed, ...calls };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00-06:00'));
  nextId = 1;
  sqlite.exec(clearCacheSql);
  state.menuDayRequests = [];
  state.fileRequests = [];
  state.files = 'missing';
  vi.stubGlobal('fetch', fileFetch);
  state.remote.failDates = new Set();
  state.remote.failTables = new Set();
  state.remote.notifications = [notice('welcome')];
  state.remote.location = [hall('j2', 'J2 Dining'), hall('jcl', 'JCL Dining')];
  state.remote.menus = [
    menuDay('2026-12-03', 'j2', ['Pasta', 'Tacos']),
    menuDay('2026-12-04', 'j2', ['Curry']),
    menuDay('2026-12-04', 'jcl', ['Ramen']),
  ];
});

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
    expect(result.shared).toMatch(/^2:/);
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

    const second = await sync(first.versions, first.shared);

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

    const second = await sync(first.versions, first.shared);

    expect(second.changed).toBe(true);
    expect(state.menuDayRequests).toEqual(['2026-12-03']);
    expect(cachedFoods('2026-12-03')).toEqual(['Burgers']);
    expect(cachedFoods('2026-12-04')).toEqual(['Curry', 'Ramen']);
    expect(count('nutrition')).toBe(3);
  });

  it('removes a day that is no longer on the server', async () => {
    const first = await sync();
    state.remote.menus = state.remote.menus.filter((item) => item.date !== '2026-12-03');

    const second = await sync(first.versions, first.shared);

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
        syncedSharedVersion: null,
        syncedScoresVersion: null,
        keep: () => [],
        onCachedDates: () => {},
        onVersionsChange: (next) => {
          versions = next;
        },
        onSharedVersionChange: () => {},
        onScoresVersionChange: () => {},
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

    await expect(sync(first.versions, null)).rejects.toThrow('Supabase returned no locations');

    expect(count('location')).toBe(2);
    expect(cachedFoods('2026-12-03')).toEqual(['Pasta', 'Tacos']);
  });

  it('keeps updating menus and the saved notifications when they fail to load', async () => {
    const first = await sync();
    state.remote.failTables = new Set(['notifications', 'app_information']);
    state.remote.location = [...state.remote.location, hall('kins', 'Kins Dining')];
    state.remote.menus = [...state.remote.menus, menuDay('2026-12-05', 'kins', ['Soup'])];

    const second = await sync(first.versions, first.shared);

    expect(second.changed).toBe(true);
    expect(count('location')).toBe(3);
    expect(cachedFoods('2026-12-05')).toEqual(['Soup']);
    expect(count('notifications')).toBe(1);
    expect(second.shared).not.toBe(first.shared);

    state.remote.failTables = new Set();
    state.remote.notifications = [notice('welcome'), notice('finals')];
    await sync(second.versions, second.shared);

    expect(count('notifications')).toBe(2);
  });

  it('still fails when the places fail to load', async () => {
    state.remote.failTables = new Set(['location_type']);

    await expect(sync()).rejects.toThrow('location_type unavailable');
  });

  it('skips the optional tables when asked, keeping the saved copy', async () => {
    const first = await sync();
    state.remote.notifications = [];

    await sync(first.versions, first.shared, true);

    expect(count('notifications')).toBe(1);
  });

  it('rewrites the places when the cache lost them', async () => {
    const first = await sync();
    state.sqlite.exec('DELETE FROM location');

    const second = await sync(first.versions, first.shared);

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

    const second = await sync(first.versions, first.shared);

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
});
