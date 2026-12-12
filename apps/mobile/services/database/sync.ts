import {
  chunk,
  dishScoreKey,
  flattenMenuTree,
  getTablesVersion,
  localTableVersion,
  type MenuCalendarDay,
  type MenuDayVersions,
  menuCalendarFilePath,
  menuDayFilePath,
  parseMenuCalendar,
  parseSyncTableVersions,
  planMenuDays,
  planTableSync,
  type RowWithId,
  SYNC_TABLE_GROUPS,
  type SyncTableGroup,
  type SyncTableVersions,
} from '@ut-dining/core';
import type { SQLiteBindValue } from 'expo-sqlite';
import migrations from '~/drizzle/migrations';
import { getTodayInCentralTime } from '~/utils/date';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';
import { writerDb } from './connection';
import type { DownloadedMenuTree } from './menuDayHydrate';
import { fromMenuFile } from './menuFiles';
import * as schema from './schema';
import { allergens, food_item, location, menu, menu_category, nutrition } from './schema';
import type { DrizzleDB } from './types';

const optionalRows = <T>(
  name: string,
  result: { data: T[] | null; error: { message: string } | null },
): T[] | null => {
  if (!result.error) return result.data ?? [];
  log.warn(`${name} did not load, keeping the saved copy`, { error: result.error.message });
  return null;
};

const fetchTableVersions = async (): Promise<SyncTableVersions | null> => {
  const { data, error } = await supabase.rpc('sync_versions');
  if (error) {
    log.warn('Table versions did not load, downloading every table', { error: error.message });
    return null;
  }
  return parseSyncTableVersions(data);
};

const fetchPlaces = async () => {
  const [locationResult, locationTypeResult] = await Promise.all([
    supabase.from('location').select('*').order('id'),
    supabase.from('location_type').select('*').order('id'),
  ]);
  for (const result of [locationResult, locationTypeResult]) {
    if (result.error) throw new Error(result.error.message);
  }
  const places = {
    location: locationResult.data ?? [],
    location_type: locationTypeResult.data ?? [],
  };
  if (places.location.length === 0) throw new Error('Supabase returned no locations');
  return places;
};

const fetchAppInformation = async () =>
  optionalRows('App information', await supabase.from('app_information').select('*').order('id'));

const fetchInbox = async () => {
  const [notificationResult, typeResult] = await Promise.all([
    supabase.from('notifications').select('*').order('id'),
    supabase.from('notification_types').select('*').order('id'),
  ]);
  const notifications = optionalRows('Notifications', notificationResult);
  const notificationTypes = optionalRows('Notification types', typeResult);
  return notifications && notificationTypes
    ? { notifications, notification_types: notificationTypes }
    : null;
};

const fetchDishScores = async () => {
  const { data, error } = await supabase.rpc('dish_scores');
  if (error) {
    log.warn('Dish scores did not load', { error: error.message });
    return null;
  }
  return (data ?? []).map((row) => ({
    id: dishScoreKey(row.location_id, row.dish),
    location_id: row.location_id,
    dish: row.dish,
    liked: row.liked,
    total: row.total,
  }));
};

export const refreshDishScores = async (): Promise<boolean> => {
  const rows = await fetchDishScores();
  if (!rows) return false;
  await runStatements(writerDb, dishScoreStatements(writerDb, rows));
  return true;
};

const parseMenuDayTreeList = (value: unknown): DownloadedMenuTree[] => {
  if (!Array.isArray(value)) throw new Error('Menu day is not a list');
  return value as DownloadedMenuTree[];
};

const MENU_DAY_FETCH_CONCURRENCY = 2;

const fetchMenuDayTree = (date: string) =>
  fromMenuFile(menuDayFilePath(date), parseMenuDayTreeList, async () => {
    const { data, error } = await supabase.rpc('get_menu_day', { arg_date: date });
    if (error) throw new Error(error.message);
    return parseMenuDayTreeList(data);
  });

const fetchMenuDay = async (date: string) => flattenMenuTree(await fetchMenuDayTree(date));

export const fetchMenuCalendar = (): Promise<MenuCalendarDay[]> =>
  fromMenuFile(menuCalendarFilePath(), parseMenuCalendar, async () => {
    const { data, error } = await supabase.rpc('get_menu_calendar');
    if (error) throw new Error(error.message);
    return parseMenuCalendar(data);
  });

const fetchMenuVersions = async (): Promise<MenuDayVersions> =>
  Object.fromEntries((await fetchMenuCalendar()).map((day) => [day.date, day.version]));

// biome-ignore lint/suspicious/noExplicitAny: Drizzle table types are complex
type InsertGroup = [any, Record<string, unknown>[], number];

function* insertStatements(db: DrizzleDB, groups: InsertGroup[]) {
  for (const [table, rows, chunkSize] of groups) {
    for (const rowChunk of chunk(rows, chunkSize)) {
      yield db.insert(table).values(rowChunk).onConflictDoNothing().toSQL();
    }
  }
}

const runStatements = (db: DrizzleDB, statements: Iterable<{ sql: string; params: unknown[] }>) =>
  db.$client.withExclusiveTransactionAsync(async (tx) => {
    for (const { sql: statement, params } of statements) {
      await tx.runAsync(statement, params as SQLiteBindValue[]);
    }
  });

const DELETE_MENU_DAYS_SQL = (dates: string) => [
  `DELETE FROM nutrition WHERE id IN (SELECT nutrition_id FROM food_item WHERE menu_category_id IN (SELECT id FROM menu_category WHERE menu_id IN (SELECT id FROM menu WHERE date IN (${dates}))))`,
  `DELETE FROM allergens WHERE id IN (SELECT allergens_id FROM food_item WHERE menu_category_id IN (SELECT id FROM menu_category WHERE menu_id IN (SELECT id FROM menu WHERE date IN (${dates}))))`,
  `DELETE FROM food_item WHERE menu_category_id IN (SELECT id FROM menu_category WHERE menu_id IN (SELECT id FROM menu WHERE date IN (${dates})))`,
  `DELETE FROM menu_category WHERE menu_id IN (SELECT id FROM menu WHERE date IN (${dates}))`,
  `DELETE FROM menu WHERE date IN (${dates})`,
];

function* deleteMenuDaysStatements(dates: string[]) {
  const placeholders = dates.map(() => '?').join(',');
  for (const statement of DELETE_MENU_DAYS_SQL(placeholders)) {
    yield { sql: statement, params: dates };
  }
}

type DishScoreRows = NonNullable<Awaited<ReturnType<typeof fetchDishScores>>>;

function* dishScoreStatements(db: DrizzleDB, rows: DishScoreRows) {
  yield db.delete(schema.dish_score).toSQL();
  yield* insertStatements(db, [[schema.dish_score, rows, 150]]);
}

type Places = Awaited<ReturnType<typeof fetchPlaces>>;
type AppInformationRows = NonNullable<Awaited<ReturnType<typeof fetchAppInformation>>>;
type Inbox = NonNullable<Awaited<ReturnType<typeof fetchInbox>>>;

function* placesStatements(db: DrizzleDB, places: Places) {
  yield db.delete(location).toSQL();
  yield db.delete(schema.location_type).toSQL();
  yield* insertStatements(db, [
    [schema.location_type, places.location_type, 150],
    [location, places.location, 45],
  ]);
}

function* appInformationStatements(db: DrizzleDB, rows: AppInformationRows) {
  yield db.delete(schema.app_information).toSQL();
  yield* insertStatements(db, [[schema.app_information, rows, 150]]);
}

function* inboxStatements(db: DrizzleDB, inbox: Inbox) {
  yield db.delete(schema.notifications).toSQL();
  yield db.delete(schema.notification_types).toSQL();
  yield* insertStatements(db, [
    [schema.notification_types, inbox.notification_types, 200],
    [
      schema.notifications,
      inbox.notifications.map((notification) => ({
        ...notification,
        sent_at: notification.scheduled_at || notification.created_at,
      })),
      150,
    ],
  ]);
}

interface TableDownload {
  group: SyncTableGroup;
  rows: Record<string, readonly RowWithId[]>;
  statements: (db: DrizzleDB) => Iterable<{ sql: string; params: unknown[] }>;
}

const downloadTables = async (group: SyncTableGroup): Promise<TableDownload | null> => {
  switch (group) {
    case 'places': {
      const places = await fetchPlaces();
      return { group, rows: places, statements: (db) => placesStatements(db, places) };
    }
    case 'app_information': {
      const rows = await fetchAppInformation();
      return rows
        ? {
            group,
            rows: { app_information: rows },
            statements: (db) => appInformationStatements(db, rows),
          }
        : null;
    }
    case 'inbox': {
      const inbox = await fetchInbox();
      return inbox ? { group, rows: inbox, statements: (db) => inboxStatements(db, inbox) } : null;
    }
    case 'dish_scores': {
      const rows = await fetchDishScores();
      return rows
        ? { group, rows: { dish_score: rows }, statements: (db) => dishScoreStatements(db, rows) }
        : null;
    }
  }
};

const OPTIONAL_GROUPS: readonly SyncTableGroup[] = ['app_information', 'inbox'];

function* menuDayStatements(db: DrizzleDB, date: string, rows: ReturnType<typeof flattenMenuTree>) {
  yield* deleteMenuDaysStatements([date]);
  yield* insertStatements(db, [
    [menu, rows.menu as Record<string, unknown>[], 300],
    [menu_category, rows.menu_category as Record<string, unknown>[], 400],
    [nutrition, rows.nutrition as Record<string, unknown>[], 300],
    [allergens, rows.allergens as Record<string, unknown>[], 300],
    [food_item, rows.food_item as Record<string, unknown>[], 400],
  ]);
}

interface MenuSyncOptions {
  force: boolean;
  syncedVersions: MenuDayVersions;
  syncedTableVersions: SyncTableVersions;
  keep: () => readonly string[];
  onCachedDates: (dates: readonly string[]) => void;
  onVersionsChange: (versions: MenuDayVersions) => void;
  onTableVersionsChange: (versions: SyncTableVersions) => void;
  onCacheChange: () => void | Promise<void>;
  skipOptionalTables?: boolean;
}

const readCachedMenuDates = async (db: DrizzleDB) =>
  (await db.selectDistinct({ date: menu.date }).from(menu)).map((row) => row.date);

const hasCachedLocations = async (db: DrizzleDB) =>
  (await db.select({ id: location.id }).from(location).limit(1)).length > 0;

const syncTables = async (
  db: DrizzleDB,
  remote: SyncTableVersions | null,
  { force, syncedTableVersions, onTableVersionsChange, skipOptionalTables }: MenuSyncOptions,
) => {
  const schemaVersion = migrations.journal.entries.length;
  const hasPlaces = await hasCachedLocations(db);
  const plan = planTableSync({
    remote,
    synced: syncedTableVersions,
    schemaVersion,
    force,
    hasPlaces,
    groups: SYNC_TABLE_GROUPS.filter(
      (group) => !(skipOptionalTables && OPTIONAL_GROUPS.includes(group)),
    ),
  });
  const downloads = await Promise.all(plan.map(downloadTables));

  let versions = syncedTableVersions;
  let changed = false;
  for (const download of downloads) {
    if (!download) continue;
    const version = localTableVersion(
      schemaVersion,
      remote?.[download.group] ?? getTablesVersion(download.rows),
    );
    const missing = download.group === 'places' && !hasPlaces;
    if (!force && !missing && version === versions[download.group]) continue;
    await runStatements(db, download.statements(db));
    versions = { ...versions, [download.group]: version };
    onTableVersionsChange(versions);
    changed = true;
  }
  return changed;
};

export const syncCacheWithSupabase = async (options: MenuSyncOptions): Promise<boolean> => {
  const { force, syncedVersions, keep, onCachedDates, onVersionsChange, onCacheChange } = options;
  const db = writerDb;
  const [remoteTables, remote] = await Promise.all([fetchTableVersions(), fetchMenuVersions()]);

  let changed = await syncTables(db, remoteTables, options);
  if (changed) await onCacheChange();
  const cachedDates = await readCachedMenuDates(db);
  const plan = planMenuDays({
    remote,
    synced: syncedVersions,
    cachedDates,
    today: getTodayInCentralTime(),
    force,
    keep: keep(),
  });

  let versions = syncedVersions;

  if (plan.remove.length > 0) {
    await runStatements(db, deleteMenuDaysStatements(plan.remove));
    versions = Object.fromEntries(
      Object.entries(versions).filter(([date]) => !plan.remove.includes(date)),
    );
    onVersionsChange(versions);
    changed = true;
    await onCacheChange();
  }

  if (plan.fetch.length > 0) {
    const settle = (date: string) =>
      fetchMenuDay(date).then(
        (rows) => ({ ok: true as const, rows }),
        (error: unknown) => ({ ok: false as const, error }),
      );
    const pending = plan.fetch.slice(0, MENU_DAY_FETCH_CONCURRENCY).map(settle);
    let pendingNotify = false;
    for (let i = 0; i < plan.fetch.length; i += 1) {
      const date = plan.fetch[i];
      const settled = await pending[i];
      const next = plan.fetch[i + MENU_DAY_FETCH_CONCURRENCY];
      if (next !== undefined) pending.push(settle(next));
      if (!settled.ok) {
        if (pendingNotify) await onCacheChange();
        throw settled.error;
      }
      await runStatements(db, menuDayStatements(db, date, settled.rows));
      versions = { ...versions, [date]: remote[date] };
      onVersionsChange(versions);
      changed = true;
      if (i === 0) {
        await onCacheChange();
      } else {
        pendingNotify = true;
      }
    }
    if (pendingNotify) await onCacheChange();
  }

  onCachedDates(await readCachedMenuDates(db));
  return changed;
};

interface InFlightDayDownload {
  tree: DownloadedMenuTree[] | null;
  listeners: Set<(tree: DownloadedMenuTree[]) => void>;
  promise: Promise<void>;
}

const inFlightDayDownloads = new Map<string, InFlightDayDownload>();

export const downloadMenuDay = async (
  date: string,
  onDownloaded?: (tree: DownloadedMenuTree[]) => void,
) => {
  const existing = inFlightDayDownloads.get(date);
  if (existing) {
    if (onDownloaded) {
      if (existing.tree) onDownloaded(existing.tree);
      else existing.listeners.add(onDownloaded);
    }
    return existing.promise;
  }

  const entry: InFlightDayDownload = {
    tree: null,
    listeners: new Set(onDownloaded ? [onDownloaded] : []),
    promise: Promise.resolve(),
  };

  entry.promise = (async () => {
    try {
      const tree = await fetchMenuDayTree(date);
      entry.tree = tree;
      for (const listener of entry.listeners) {
        try {
          listener(tree);
        } catch (error) {
          log.warn('Showing a downloaded menu day failed', { date, error });
        }
      }
      entry.listeners.clear();
      const rows = flattenMenuTree(tree);
      await runStatements(writerDb, menuDayStatements(writerDb, date, rows));
    } finally {
      inFlightDayDownloads.delete(date);
    }
  })();

  inFlightDayDownloads.set(date, entry);
  return entry.promise;
};
