import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { menuDaySource } from '@ut-dining/core';
import { useEffect, useSyncExternalStore } from 'react';
import {
  buildLocationDayMenusFromTree,
  type DownloadedMenuTree,
  downloadMenuDay,
  getCachedMenuDatesForLocation,
  type LocationHeaderFields,
} from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import type { MenuDayDownloadState } from '~/utils/menuList';
import { useDatabase } from './useDatabase';
import { useLocationDetails } from './useLocationDetails';
import { useMenuCalendar } from './useMenuCalendar';

export const MENU_DAY_DOWNLOAD_KEY = 'menuDayDownload';
export const LOCATION_CACHED_DATES_KEY = 'locationCachedDates';

interface HydratedDayEntry {
  version: string;
  hasMenu: boolean;
}

const hydratedDays = new Map<string, HydratedDayEntry>();
const hydratedListeners = new Set<() => void>();

const subscribeHydrated = (listener: () => void) => {
  hydratedListeners.add(listener);
  return () => {
    hydratedListeners.delete(listener);
  };
};

const notifyHydrated = () => {
  for (const listener of hydratedListeners) listener();
};

const hydratedKey = (location: string, date: string) => `${location}|${date}`;

const addCachedDate = (queryClient: QueryClient, locationId: string, date: string) => {
  queryClient.setQueryData<ReadonlySet<string>>(
    [LOCATION_CACHED_DATES_KEY, locationId],
    (current) => {
      if (!current) return current;
      if (current.has(date)) return current;
      const next = new Set(current);
      next.add(date);
      return next;
    },
  );
};

const seedDownloadedDay = (
  queryClient: QueryClient,
  location: string,
  locationData: LocationHeaderFields,
  date: string,
  version: string,
  tree: readonly DownloadedMenuTree[],
) => {
  const { names, menus } = buildLocationDayMenusFromTree(locationData, location, tree);
  queryClient.setQueryData(['menuNames', location, date], { date, names });
  for (const [meal, data] of menus.entries()) {
    queryClient.setQueryData(['menuData', location, meal, date], { date, menu: meal, data });
  }
  const locationsInTree = new Set<string>();
  for (const menuRow of tree) {
    if (typeof menuRow.location_id === 'string') locationsInTree.add(menuRow.location_id);
  }
  for (const locId of locationsInTree) {
    addCachedDate(queryClient, locId, date);
  }
  hydratedDays.set(hydratedKey(location, date), { version, hasMenu: names.length > 0 });
  notifyHydrated();
};

export const prefetchRemoteMenuDay = (
  queryClient: QueryClient,
  location: string,
  locationData: LocationHeaderFields,
  date: string,
  version: string,
) =>
  queryClient.prefetchQuery({
    queryKey: [MENU_DAY_DOWNLOAD_KEY, date, version],
    queryFn: async () => {
      try {
        await downloadMenuDay(date, (tree) => {
          seedDownloadedDay(queryClient, location, locationData, date, version, tree);
        });
        useMenuCalendarStore.getState().markLoaded(date, version);
        return version;
      } catch (error) {
        hydratedDays.delete(hydratedKey(location, date));
        notifyHydrated();
        throw error;
      }
    },
    staleTime: Number.POSITIVE_INFINITY,
    retry: 0,
  });

export function useLocationCachedDates(locationId: string | null) {
  const db = useDatabase();
  return useQuery({
    queryKey: [LOCATION_CACHED_DATES_KEY, locationId],
    queryFn: async (): Promise<ReadonlySet<string>> =>
      new Set(locationId === null ? [] : await getCachedMenuDatesForLocation(db, locationId)),
    enabled: locationId !== null,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useMenuDayDownload(location: string, date: string): MenuDayDownloadState {
  const queryClient = useQueryClient();
  const { locationData } = useLocationDetails(location);
  const locationId = locationData?.id ?? null;
  const cachedDates = useLocationCachedDates(locationId);
  const cached = cachedDates.data ? cachedDates.data.has(date) : null;
  const synced = useDataSyncStore((state) => state.menuDayVersions);
  const calendar = useMenuCalendar();
  const loaded = useMenuCalendarStore((state) => state.loaded);
  const source = menuDaySource({
    date,
    locationId,
    synced,
    calendar,
    loaded,
    cached,
  });
  const version = source.kind === 'download' ? source.version : null;

  const key = hydratedKey(location, date);
  const hydrated = useSyncExternalStore(
    subscribeHydrated,
    () => hydratedDays.get(key),
    () => undefined,
  );

  const query = useQuery({
    queryKey: [MENU_DAY_DOWNLOAD_KEY, date, version],
    queryFn: async () => {
      if (version === null) return null;
      try {
        await downloadMenuDay(date, (tree) => {
          if (locationData) {
            seedDownloadedDay(queryClient, location, locationData, date, version, tree);
          }
        });
        useMenuCalendarStore.getState().markLoaded(date, version);
        if (!locationData) {
          await queryClient.invalidateQueries({
            predicate: (entry) =>
              ['menuNames', 'menuData', LOCATION_CACHED_DATES_KEY].includes(
                String(entry.queryKey[0]),
              ) &&
              (entry.queryKey[0] === LOCATION_CACHED_DATES_KEY || entry.queryKey.includes(date)),
          });
        }
        return version;
      } catch (error) {
        hydratedDays.delete(key);
        notifyHydrated();
        throw error;
      }
    },
    enabled: version !== null && locationData !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });

  const removedSinceDownload =
    version !== null &&
    query.isSuccess &&
    cachedDates.dataUpdatedAt > query.dataUpdatedAt &&
    cached === false;
  const { refetch } = query;
  useEffect(() => {
    if (removedSinceDownload) void refetch();
  }, [removedSinceDownload, refetch]);

  switch (source.kind) {
    case 'cache':
      return 'ready';
    case 'none':
      return 'no-menu';
    case 'checking':
      return 'downloading';
    case 'download':
      if (query.isError) return 'failed';
      if (hydrated?.version === version && !removedSinceDownload) {
        return hydrated.hasMenu ? 'ready' : 'no-menu';
      }
      return query.isSuccess && !query.isFetching && !removedSinceDownload
        ? 'no-menu'
        : 'downloading';
  }
}
