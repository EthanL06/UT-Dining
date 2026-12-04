import {
  decideSync,
  loadedMenuDaysInCache,
  loadedMenuDaysToKeep,
  singleFlight,
} from '@ut-dining/core';
import { eq } from 'drizzle-orm';
import { type DrizzleDB, syncCacheWithSupabase } from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import { useQaBreakStore } from '~/store/useQaBreakStore';
import * as schema from '../services/database/schema';

const MENU_CHECK_INTERVAL_MS = 15 * 60 * 1000;
const SYNC_DEADLINE_MS = 120_000;

interface SyncRun {
  force: boolean;
  onCacheChange: () => void | Promise<void>;
}

const rejectAfter = (ms: number) =>
  new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Sync timed out')), ms);
  });

const syncWithSupabase = singleFlight(async ({ force, onCacheChange }: SyncRun) => {
  const store = useDataSyncStore.getState();
  const keep = () => {
    const calendarStore = useMenuCalendarStore.getState();
    return loadedMenuDaysToKeep(calendarStore.loaded, calendarStore.calendar);
  };
  const cache: { dates: readonly string[] | null } = { dates: null };
  const changed = await Promise.race([
    syncCacheWithSupabase({
      force,
      syncedVersions: store.menuDayVersions,
      syncedSharedVersion: store.sharedTablesVersion,
      syncedScoresVersion: store.dishScoresVersion,
      keep,
      onCachedDates: (dates) => {
        cache.dates = dates;
      },
      onVersionsChange: store.setMenuDayVersions,
      onSharedVersionChange: store.setSharedTablesVersion,
      onScoresVersionChange: store.setDishScoresVersion,
      onCacheChange,
      skipOptionalTables: useQaBreakStore.getState().broken.includes('extra-tables'),
    }),
    rejectAfter(SYNC_DEADLINE_MS),
  ]);
  const latest = useMenuCalendarStore.getState();
  const kept = loadedMenuDaysToKeep(latest.loaded, latest.calendar);
  latest.keepLoaded(cache.dates === null ? kept : loadedMenuDaysInCache(kept, cache.dates));
  store.setLastSupabaseQueryTime(Date.now());
  return changed;
});

export const readCachedMenuData = async (db: DrizzleDB) => {
  const [data, types] = await Promise.all([
    db
      .select()
      .from(schema.location)
      .innerJoin(schema.location_type, eq(schema.location.type_id, schema.location_type.id))
      .orderBy(schema.location.display_order)
      .then((joinedData) =>
        joinedData.map(({ location, location_type }) => ({
          ...location,
          type: location_type.name,
        })),
      ),
    db.select().from(schema.location_type).orderBy(schema.location_type.display_order),
  ]);

  return { locations: data, locationTypes: types };
};

export const syncMenuData = async ({
  force = false,
  onCacheChange = () => {},
}: Partial<SyncRun> = {}): Promise<boolean> => {
  const decision = decideSync({
    isConnected: true,
    force,
    lastSyncedAt: useDataSyncStore.getState().lastSupabaseQueryTime,
    now: Date.now(),
    intervalMs: MENU_CHECK_INTERVAL_MS,
  });
  if (decision.kind !== 'sync') return false;

  return syncWithSupabase({ force, onCacheChange });
};
