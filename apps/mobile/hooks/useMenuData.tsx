import {
  keepPreviousData,
  type QueryClient,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toCentralTime } from '@ut-dining/core';
import { useEffect, useMemo, useState } from 'react';
import {
  getLocationMenuData,
  getLocationMenusByDates,
  type Location,
} from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import { useForcedSkeletons } from '~/store/useQaSkeletonStore';
import { getTodayInCentralTime } from '~/utils/date';
import { useMealTimes } from '~/utils/locations';
import { adjacentUncachedDays, menuDays, prefetchOrder } from '~/utils/menuDays';
import { menuDayStatus } from '~/utils/menuList';
import { useDatabase } from './useDatabase';
import { useLocationDetails } from './useLocationDetails';
import { useMenuCalendar } from './useMenuCalendar';
import {
  prefetchRemoteMenuDay,
  useLocationCachedDates,
  useMenuDayDownload,
} from './useMenuDayDownload';

type Database = ReturnType<typeof useDatabase>;

type DayNames = { date: string; names: (string | null)[] };
type DayMenu = { date: string; menu: string; data: Location | null };

const NO_NAMES: (string | null)[] = [];

const pickDefaultMenu = (
  menuNames: (string | null)[],
  mealTimes: ReturnType<typeof useMealTimes>,
) => {
  const now = toCentralTime().time;
  const breakfastEnd = mealTimes?.breakfast?.closeTime ?? 1100;
  const lunchEnd = mealTimes?.lunch?.closeTime ?? 1700;
  const meal = now < breakfastEnd ? 'Breakfast' : now < lunchEnd ? 'Lunch' : 'Dinner';
  return menuNames.find((name) => name === meal) ?? menuNames[0];
};

const CACHED_DAYS_PREFETCH_DELAY_MS = 30;
const REMOTE_DAYS_PREFETCH_DELAY_MS = 250;
const STALE_MS = Number.POSITIVE_INFINITY;
const GC_MS = 30 * 60 * 1000;

const seedDayFromSql = (
  queryClient: QueryClient,
  location: string,
  date: string,
  names: string[],
  menus: Map<string, Location>,
) => {
  queryClient.setQueryData<DayNames>(['menuNames', location, date], { date, names });
  for (const [meal, data] of menus.entries()) {
    queryClient.setQueryData<DayMenu>(['menuData', location, meal, date], {
      date,
      menu: meal,
      data,
    });
  }
};

const namesQuery = (queryClient: QueryClient, db: Database, location: string, date: string) => ({
  queryKey: ['menuNames', location, date],
  queryFn: async (): Promise<DayNames> => {
    const byDate = await getLocationMenusByDates(db, location, [date]);
    const day = byDate.get(date);
    if (!day) return { date, names: [] };
    for (const [meal, data] of day.menus.entries()) {
      queryClient.setQueryData<DayMenu>(['menuData', location, meal, date], {
        date,
        menu: meal,
        data,
      });
    }
    return { date, names: day.names };
  },
  staleTime: STALE_MS,
});

const menuQuery = (db: Database, location: string, menu: string, date: string) => ({
  queryKey: ['menuData', location, menu, date],
  queryFn: async (): Promise<DayMenu> => ({
    date,
    menu,
    data: (await getLocationMenuData(db, location, menu, date)) as Location | null,
  }),
  staleTime: STALE_MS,
});

export function useMenuData(location: string, date?: string, initialMenu?: string) {
  const forced = useForcedSkeletons();
  const db = useDatabase();
  const queryClient = useQueryClient();
  const [selectedMenu, setSelectedMenu] = useState<string | null>(initialMenu ?? null);

  const targetDate = date || getTodayInCentralTime();
  const download = useMenuDayDownload(location, targetDate);
  const dayReady = download === 'ready';
  const mealTimes = useMealTimes(location);
  const { locationData } = useLocationDetails(location);
  const locationId = locationData?.id ?? null;
  const { data: cachedDates } = useLocationCachedDates(locationId);
  const calendar = useMenuCalendar();
  const synced = useDataSyncStore((state) => state.menuDayVersions);
  const loaded = useMenuCalendarStore((state) => state.loaded);

  const names = useQuery({
    ...namesQuery(queryClient, db, location, targetDate),
    gcTime: GC_MS,
    refetchOnWindowFocus: false,
    enabled: !!location && dayReady,
    placeholderData: keepPreviousData,
  });
  const namesForDay = names.data?.date === targetDate ? names.data.names : null;
  const latestNames = names.data?.names ?? NO_NAMES;
  const [heldNames, setHeldNames] = useState(NO_NAMES);
  if (latestNames.length > 0 && latestNames !== heldNames) setHeldNames(latestNames);

  const defaultMenu = useMemo(() => {
    if (namesForDay === null) return null;
    if (selectedMenu && namesForDay.includes(selectedMenu)) return selectedMenu;
    return pickDefaultMenu(namesForDay, mealTimes) ?? null;
  }, [selectedMenu, namesForDay, mealTimes]);

  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const candidates = cachedDates
          ? [...cachedDates].filter((day) => day !== targetDate)
          : prefetchOrder(menuDays(getTodayInCentralTime()), targetDate);
        const missing = candidates.filter((day) => {
          const state = queryClient.getQueryState(['menuNames', location, day]);
          return !state || state.isInvalidated || state.data === undefined;
        });
        if (missing.length === 0 || cancelled) return;
        const byDate = await getLocationMenusByDates(db, location, missing);
        if (cancelled) return;
        for (const [day, entry] of byDate.entries()) {
          seedDayFromSql(queryClient, location, day, entry.names, entry.menus);
        }
      })().catch(() => {});
    }, CACHED_DAYS_PREFETCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [location, targetDate, cachedDates, db, queryClient]);

  useEffect(() => {
    if (!location || !locationData || !calendar) return;
    const adjacent = adjacentUncachedDays({
      calendar,
      targetDate,
      locationId: locationData.id,
      synced,
      loaded,
      cachedDates,
      limit: 2,
    });
    if (adjacent.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        for (const day of adjacent) {
          if (cancelled) return;
          await prefetchRemoteMenuDay(
            queryClient,
            location,
            locationData,
            day.date,
            day.version,
          ).catch(() => {});
        }
      })();
    }, REMOTE_DAYS_PREFETCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [location, locationData, targetDate, calendar, synced, loaded, cachedDates, queryClient]);

  const menu = useQuery({
    ...menuQuery(db, location, defaultMenu ?? '', targetDate),
    gcTime: GC_MS,
    refetchOnWindowFocus: false,
    enabled: !!location && !!defaultMenu && dayReady,
    placeholderData: keepPreviousData,
  });

  const status = menuDayStatus({
    forced,
    download,
    targetDate,
    namesDate: names.data?.date ?? null,
    defaultMenu,
    menuFor: menu.data ? { date: menu.data.date, menu: menu.data.menu } : null,
    failed: !!names.error || !!menu.error,
  });

  const shownNames =
    status === 'no-menu'
      ? NO_NAMES
      : latestNames.length === 0 && status === 'loading'
        ? heldNames
        : latestNames;
  const filters = useMemo(
    () =>
      shownNames.map((menuName) => ({
        title: menuName || '',
        id: menuName || '',
      })),
    [shownNames],
  );

  return {
    menuData: status === 'ready' ? (menu.data?.data ?? null) : null,
    status,
    selectedMenu: defaultMenu ?? menu.data?.menu ?? selectedMenu,
    setSelectedMenu,
    filters,
  };
}
