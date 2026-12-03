import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toCentralTime } from '@ut-dining/core';
import { useEffect, useMemo, useState } from 'react';
import {
  getLocationMenuData,
  getLocationMenuNames,
  type Location,
} from '~/services/database/database';
import { useForcedSkeletons } from '~/store/useQaSkeletonStore';
import { getTodayInCentralTime } from '~/utils/date';
import { getMealTimes } from '~/utils/locations';
import { menuDays, prefetchOrder } from '~/utils/menuDays';
import { menuDayStatus } from '~/utils/menuList';
import { useDatabase } from './useDatabase';
import { useMenuDayDownload } from './useMenuDayDownload';

type Database = ReturnType<typeof useDatabase>;

type DayNames = { date: string; names: (string | null)[] };
type DayMenu = { date: string; menu: string; data: Location | null };

const NO_NAMES: (string | null)[] = [];

const pickDefaultMenu = (
  menuNames: (string | null)[],
  mealTimes: ReturnType<typeof getMealTimes>,
) => {
  const now = toCentralTime().time;
  const breakfastEnd = mealTimes?.breakfast?.closeTime ?? 1100;
  const lunchEnd = mealTimes?.lunch?.closeTime ?? 1700;
  const meal = now < breakfastEnd ? 'Breakfast' : now < lunchEnd ? 'Lunch' : 'Dinner';
  return menuNames.find((name) => name === meal) ?? menuNames[0];
};

const OTHER_DAYS_PREFETCH_DELAY_MS = 300;
const STALE_MS = 5 * 60 * 1000;

const namesQuery = (db: Database, location: string, date: string) => ({
  queryKey: ['menuNames', location, date],
  queryFn: async (): Promise<DayNames> => ({
    date,
    names: await getLocationMenuNames(db, location, date),
  }),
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

  const names = useQuery({
    ...namesQuery(db, location, targetDate),
    gcTime: 10 * 60 * 1000,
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
    return pickDefaultMenu(namesForDay, getMealTimes(db, location)) ?? null;
  }, [selectedMenu, namesForDay, db, location]);

  useEffect(() => {
    if (namesForDay === null) return;
    for (const menuName of namesForDay) {
      if (menuName) void queryClient.prefetchQuery(menuQuery(db, location, menuName, targetDate));
    }
  }, [namesForDay, location, db, queryClient, targetDate]);

  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const prefetchDay = async (day: string) => {
      const { names: dayNames } = await queryClient.fetchQuery(namesQuery(db, location, day));
      for (const menuName of dayNames) {
        if (cancelled) return;
        if (!menuName) continue;
        await queryClient.prefetchQuery(menuQuery(db, location, menuName, day));
      }
    };
    const timer = setTimeout(() => {
      void (async () => {
        for (const day of prefetchOrder(menuDays(getTodayInCentralTime()), targetDate)) {
          if (cancelled) return;
          await prefetchDay(day).catch(() => {});
        }
      })();
    }, OTHER_DAYS_PREFETCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [location, targetDate, db, queryClient]);

  const menu = useQuery({
    ...menuQuery(db, location, defaultMenu ?? '', targetDate),
    gcTime: 10 * 60 * 1000,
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
