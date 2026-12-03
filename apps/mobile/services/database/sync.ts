import {
  chunk,
  dishScoreKey,
  fetchAllPages,
  flattenMenuTree,
  getMenuDayVersions,
  getTablesVersion,
  type MenuCalendarDay,
  type MenuDayVersions,
  parseMenuCalendar,
  planMenuDays,
} from '@ut-dining/core';
import type { SQLiteBindValue } from 'expo-sqlite';
import migrations from '~/drizzle/migrations';
import { getTodayInCentralTime } from '~/utils/date';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';
import { writerDb } from './connection';
import * as schema from './schema';
import { allergens, food_item, location, menu, menu_category, nutrition } from './schema';
import type { DrizzleDB } from './types';

const MENU_TREE_SELECT =
  '*,menu_category(*,food_item(*,nutrition!food_item_nutrition_id_fkey(*),allergens!food_item_allergens_id_fkey(*)))';

const optionalRows = <T>(
  name: string,
  result: { data: T[] | null; error: { message: string } | null },
  skip: boolean,
): T[] | null => {
  if (skip) return null;
  if (!result.error) return result.data ?? [];
  log.warn(`${name} did not load, keeping the saved copy`, { error: result.error.message });
  return null;
};

const fetchSharedTables = async (skipOptional: boolean) => {
  const [locationResult, locationTypeResult, appInformationResult, notificationResult, typeResult] =
    await Promise.all([
      supabase.from('location').select('*').order('id'),
      supabase.from('location_type').select('*').order('id'),
      supabase.from('app_information').select('*').order('id'),
      supabase.from('notifications').select('*').order('id'),
      supabase.from('notification_types').select('*').order('id'),
    ]);

  for (const result of [locationResult, locationTypeResult]) {
    if (result.error) throw new Error(result.error.message);
  }

  const notifications = optionalRows('Notifications', notificationResult, skipOptional);
  const notificationTypes = optionalRows('Notification types', typeResult, skipOptional);
  const inbox =
    notifications && notificationTypes
      ? { notifications, notification_types: notificationTypes }
      : null;

  return {
    location: locationResult.data ?? [],
    location_type: locationTypeResult.data ?? [],
    app_information: optionalRows('App information', appInformationResult, skipOptional),
    inbox,
  };
};

type SharedTables = Awaited<ReturnType<typeof fetchSharedTables>>;

const sharedTablesVersion = (shared: SharedTables) =>
  getTablesVersion({
    location: shared.location,
    location_type: shared.location_type,
    ...(shared.app_information ? { app_information: shared.app_information } : {}),
    ...(shared.inbox ?? {}),
  });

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

const fetchMenuVersions = async () => {
  const { data, error } = await fetchAllPages((from, to) =>
    supabase.from('menu').select('id,date,updated_at').order('id').range(from, to),
  );
  if (error) throw new Error(error.message);
  return getMenuDayVersions(data ?? []);
};

type TreeRow = Record<string, unknown> & { id: number };
type MenuTree = TreeRow & {
  menu_category:
    | (TreeRow & {
        food_item: (TreeRow & { nutrition: TreeRow | null; allergens: TreeRow | null })[] | null;
      })[]
    | null;
};

const fetchMenuDay = async (date: string) => {
  const { data, error } = await supabase.from('menu').select(MENU_TREE_SELECT).eq('date', date);
  if (error) throw new Error(error.message);
  return flattenMenuTree((data ?? []) as unknown as MenuTree[]);
};

export const fetchMenuCalendar = async (): Promise<MenuCalendarDay[]> => {
  const { data, error } = await supabase.rpc('get_menu_calendar');
  if (error) throw new Error(error.message);
  return parseMenuCalendar(data);
};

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

function* sharedTableStatements(db: DrizzleDB, shared: SharedTables) {
  const { app_information: appInformation, inbox } = shared;
  for (const table of [
    ...(inbox ? [schema.notifications, schema.notification_types] : []),
    location,
    schema.location_type,
    ...(appInformation ? [schema.app_information] : []),
  ]) {
    yield db.delete(table).toSQL();
  }

  const groups: InsertGroup[] = [
    [schema.location_type, shared.location_type, 150],
    [location, shared.location, 45],
  ];
  if (appInformation) groups.push([schema.app_information, appInformation, 150]);
  if (inbox) {
    groups.push([schema.notification_types, inbox.notification_types, 200]);
    groups.push([
      schema.notifications,
      inbox.notifications.map((notification) => ({
        ...notification,
        sent_at: notification.scheduled_at || notification.created_at,
      })),
      150,
    ]);
  }
  yield* insertStatements(db, groups);
}

function* menuDayStatements(db: DrizzleDB, date: string, rows: ReturnType<typeof flattenMenuTree>) {
  yield* deleteMenuDaysStatements([date]);
  yield* insertStatements(db, [
    [menu, rows.menu as Record<string, unknown>[], 150],
    [menu_category, rows.menu_category as Record<string, unknown>[], 200],
    [nutrition, rows.nutrition as Record<string, unknown>[], 60],
    [allergens, rows.allergens as Record<string, unknown>[], 60],
    [food_item, rows.food_item as Record<string, unknown>[], 150],
  ]);
}

interface MenuSyncOptions {
  force: boolean;
  syncedVersions: MenuDayVersions;
  syncedSharedVersion: string | null;
  syncedScoresVersion: string | null;
  keep: () => readonly string[];
  onCachedDates: (dates: readonly string[]) => void;
  onVersionsChange: (versions: MenuDayVersions) => void;
  onSharedVersionChange: (version: string) => void;
  onScoresVersionChange: (version: string) => void;
  onCacheChange: () => void | Promise<void>;
  skipOptionalTables?: boolean;
}

const readCachedMenuDates = async (db: DrizzleDB) =>
  (await db.selectDistinct({ date: menu.date }).from(menu)).map((row) => row.date);

const hasCachedLocations = async (db: DrizzleDB) =>
  (await db.select({ id: location.id }).from(location).limit(1)).length > 0;

export const syncCacheWithSupabase = async ({
  force,
  syncedVersions,
  syncedSharedVersion,
  syncedScoresVersion,
  keep,
  onCachedDates,
  onVersionsChange,
  onSharedVersionChange,
  onScoresVersionChange,
  onCacheChange,
  skipOptionalTables = false,
}: MenuSyncOptions): Promise<boolean> => {
  const db = writerDb;
  const [shared, remote, dishScores] = await Promise.all([
    fetchSharedTables(skipOptionalTables),
    fetchMenuVersions(),
    fetchDishScores(),
  ]);

  if (shared.location.length === 0) {
    throw new Error('Supabase returned no locations');
  }

  let changed = false;
  const sharedVersion = `${migrations.journal.entries.length}:${sharedTablesVersion(shared)}`;
  if (force || sharedVersion !== syncedSharedVersion || !(await hasCachedLocations(db))) {
    await runStatements(db, sharedTableStatements(db, shared));
    onSharedVersionChange(sharedVersion);
    changed = true;
    await onCacheChange();
  }

  if (dishScores) {
    const scoresVersion = getTablesVersion({ dish_score: dishScores });
    if (force || scoresVersion !== syncedScoresVersion) {
      await runStatements(db, dishScoreStatements(db, dishScores));
      onScoresVersionChange(scoresVersion);
      changed = true;
      await onCacheChange();
    }
  }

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

  for (const date of plan.fetch) {
    const rows = await fetchMenuDay(date);
    await runStatements(db, menuDayStatements(db, date, rows));
    versions = { ...versions, [date]: remote[date] };
    onVersionsChange(versions);
    changed = true;
    await onCacheChange();
  }

  onCachedDates(await readCachedMenuDates(db));
  return changed;
};

export const downloadMenuDay = async (date: string) => {
  const { data, error } = await supabase.rpc('get_menu_day', { arg_date: date });
  if (error) throw new Error(error.message);
  if (!Array.isArray(data)) throw new Error('Menu day is not a list');
  const rows = flattenMenuTree(data as unknown as MenuTree[]);
  await runStatements(writerDb, menuDayStatements(writerDb, date, rows));
};
