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
import type { MenuStatus } from '~/utils/menuList';
import { useDatabase } from './useDatabase';
import { useMenuDayDownload } from './useMenuDayDownload';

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

export function useMenuData(location: string, date?: string) {
  const forced = useForcedSkeletons();
  const db = useDatabase();
  const queryClient = useQueryClient();
  const [selectedMenu, setSelectedMenu] = useState<string | null>(null);

  const targetDate = date || getTodayInCentralTime();
  const download = useMenuDayDownload(location, targetDate);
  const dayReady = download === 'ready';

  const {
    data: menuNames = [],
    isLoading: isLoadingMenuNames,
    isPlaceholderData: showingOtherDayNames,
    error: menuNamesError,
  } = useQuery({
    queryKey: ['menuNames', location, targetDate],
    queryFn: () => getLocationMenuNames(db, location, targetDate),
    staleTime: STALE_MS,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!location && dayReady,
    placeholderData: keepPreviousData,
  });

  const defaultMenu = useMemo(() => {
    if (selectedMenu && menuNames.includes(selectedMenu)) return selectedMenu;
    return pickDefaultMenu(menuNames, getMealTimes(db, location));
  }, [selectedMenu, menuNames, db, location]);

  useEffect(() => {
    if (menuNames.length > 0 && queryClient) {
      menuNames.forEach((menuName) => {
        if (menuName) {
          void queryClient.prefetchQuery({
            queryKey: ['menuData', location, menuName, targetDate],
            queryFn: () => getLocationMenuData(db, location, menuName, targetDate),
            staleTime: STALE_MS,
          });
        }
      });
    }
  }, [menuNames, location, db, queryClient, targetDate]);

  useEffect(() => {
    if (!location) return;
    let cancelled = false;
    const prefetchDay = async (day: string) => {
      const names = await queryClient.fetchQuery({
        queryKey: ['menuNames', location, day],
        queryFn: () => getLocationMenuNames(db, location, day),
        staleTime: STALE_MS,
      });
      for (const menuName of names) {
        if (cancelled) return;
        if (!menuName) continue;
        await queryClient.prefetchQuery({
          queryKey: ['menuData', location, menuName, day],
          queryFn: () => getLocationMenuData(db, location, menuName, day),
          staleTime: STALE_MS,
        });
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

  const {
    data: menuData = null,
    isLoading: isLoadingMenuData,
    isPlaceholderData: showingOtherMenu,
    error: menuDataError,
  } = useQuery({
    queryKey: ['menuData', location, defaultMenu, targetDate],
    queryFn: () => getLocationMenuData(db, location, defaultMenu as string, targetDate),
    staleTime: STALE_MS,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!location && !!defaultMenu && dayReady && !showingOtherDayNames,
    placeholderData: keepPreviousData,
  });

  const filters = useMemo(
    () =>
      menuNames.map((menuName) => ({
        title: menuName || '',
        id: menuName || '',
      })),
    [menuNames],
  );

  const status: MenuStatus = forced
    ? 'loading'
    : download === 'failed'
      ? 'offline'
      : download === 'downloading' ||
          isLoadingMenuNames ||
          showingOtherDayNames ||
          isLoadingMenuData ||
          showingOtherMenu
        ? 'loading'
        : menuNamesError || menuDataError
          ? 'error'
          : defaultMenu
            ? 'ready'
            : 'none';

  return {
    menuData: defaultMenu ? (menuData as Location | null) : null,
    status,
    selectedMenu: defaultMenu,
    setSelectedMenu,
    filters,
  };
}
