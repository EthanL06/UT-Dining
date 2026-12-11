import { createRequire } from 'node:module';
import type { MenuDayVersions, SyncTableVersions } from '@ut-dining/core';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { vi } from 'vitest';
import * as schema from './schema';

const { DatabaseSync } = await import('node:sqlite');

type Result = { data: unknown; error: { message: string } | null };

export const state = {
  files: 'missing' as 'missing' | 'served' | 'offline',
  tableVersions: 'served' as 'served' | 'missing',
  tableRequests: [] as string[],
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
  menuDaysInFlight: 0,
  maxMenuDaysInFlight: 0,
};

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
    order: async () => {
      state.tableRequests.push(table);
      return state.remote.failTables.has(table)
        ? toResult(null, `${table} unavailable`)
        : toResult(sharedRows(table));
    },
  }),
});

const versionOf = (...tables: string[]) => JSON.stringify(tables.map((table) => sharedRows(table)));

const tableVersions = () => ({
  places: versionOf('location', 'location_type'),
  app_information: versionOf('app_information'),
  inbox: versionOf('notifications', 'notification_types'),
  dish_scores: 'none',
});

export const supabaseModule = {
  supabase: {
    from: (table: string) => query(table),
    rpc: async (name: string, args?: { arg_date: string }) => {
      if (name === 'get_menu_calendar') return toResult(menuCalendar());
      if (name === 'sync_versions') {
        return state.tableVersions === 'served'
          ? toResult(tableVersions())
          : toResult(null, 'function sync_versions does not exist');
      }
      if (name === 'dish_scores') return toResult([]);
      if (name !== 'get_menu_day' || !args) return toResult(null, `unknown function ${name}`);
      state.menuDayRequests.push(args.arg_date);
      state.menuDaysInFlight += 1;
      state.maxMenuDaysInFlight = Math.max(state.maxMenuDaysInFlight, state.menuDaysInFlight);
      await new Promise((resolve) => setTimeout(resolve, 0));
      state.menuDaysInFlight -= 1;
      if (state.remote.failDates.has(args.arg_date)) {
        return toResult(null, `timeout for ${args.arg_date}`);
      }
      return toResult(menuDayRows(args.arg_date));
    },
  },
};

const fileFetch = async (input: string) => {
  const path = new URL(input).pathname;
  state.fileRequests.push(path);
  if (state.files === 'offline') throw new Error('offline');
  if (state.files === 'missing') return new Response('Not found', { status: 404 });
  if (path === '/api/menus/v1/calendar.json') return Response.json(menuCalendar());
  const date = /\/days\/(\d{4}-\d{2}-\d{2})\.json$/.exec(path)?.[1];
  return date ? Response.json(menuDayRows(date)) : new Response('Not found', { status: 404 });
};

export const connectionModule = (() => {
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
        statement.setReturnArrays(true);
        const rows = statement.all(...bound) as unknown as unknown[][];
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
})();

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

export const hall = (id: string, name: string) => ({
  id,
  name,
  type_id: 'hall',
  regular_service_hours: {},
  methods_of_payment: [],
  meal_times: [],
  force_close: false,
  has_menus: true,
});

export const notice = (id: string) => ({
  id,
  title: id,
  body: id,
  redirect_url: null,
  type: 'news',
  created_at: '2026-12-01T12:00:00Z',
  scheduled_at: null,
});

let nextId = 1;
export const menuDay = (date: string, locationId: string, foods: string[], updatedAt = 'v1') => {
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

export const cachedFoods = (date: string) =>
  (
    state.sqlite
      .prepare(
        'SELECT f.name FROM food_item f JOIN menu_category c ON c.id = f.menu_category_id JOIN menu m ON m.id = c.menu_id WHERE m.date = ? ORDER BY f.name',
      )
      .all(date) as { name: string }[]
  ).map((row) => row.name);

export const count = (table: string) =>
  (state.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

export const sync = async (
  synced: MenuDayVersions = {},
  tables: SyncTableVersions = {},
  skipOptionalTables = false,
) => {
  const calls = {
    versions: synced,
    tables,
    cachedDates: [] as readonly string[],
    cacheChanges: 0,
  };
  const { syncCacheWithSupabase } = await import('./sync');
  const changed = await syncCacheWithSupabase({
    force: false,
    syncedVersions: synced,
    syncedTableVersions: tables,
    keep: () => [],
    onCachedDates: (dates) => {
      calls.cachedDates = dates;
    },
    onVersionsChange: (versions) => {
      calls.versions = versions;
    },
    onTableVersionsChange: (next) => {
      calls.tables = next;
    },
    onCacheChange: () => {
      calls.cacheChanges++;
    },
    skipOptionalTables,
  });
  return { changed, ...calls };
};

export const restoreSyncGlobals = () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
};

export const resetSyncState = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00-06:00'));
  nextId = 1;
  sqlite.exec(clearCacheSql);
  state.menuDayRequests = [];
  state.menuDaysInFlight = 0;
  state.maxMenuDaysInFlight = 0;
  state.fileRequests = [];
  state.tableRequests = [];
  state.tableVersions = 'served';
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
};
