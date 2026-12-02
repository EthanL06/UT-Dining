import { useQuery } from '@tanstack/react-query';
import { findBySlug, type ShareTarget } from '@ut-dining/core';
import {
  getLocationMenuData,
  getLocationMenuNames,
  getShareLocations,
} from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { menuFoodNames } from '~/utils/shareContent';
import {
  nextShareStep,
  resolveShareLink,
  type ShareLinkData,
  type ShareResolution,
} from '~/utils/shareLink';
import { useDatabase } from './useDatabase';

export function useShareLink(target: ShareTarget | null): ShareResolution {
  const db = useDatabase();
  const lastSyncTime = useDataSyncStore((state) => state.lastSupabaseQueryTime);

  const query = useQuery({
    queryKey: ['shareLink', target, lastSyncTime],
    enabled: target !== null,
    queryFn: async (): Promise<ShareResolution> => {
      if (!target) return { status: 'loading' };
      const data: ShareLinkData = { locations: await getShareLocations(db) };
      const location = findBySlug(data.locations, target.location, (row) => row.name);
      if (location && target.kind !== 'place' && nextShareStep(target, data) === 'menus') {
        data.menuNames = (await getLocationMenuNames(db, location.name, target.date)).filter(
          (menu): menu is string => typeof menu === 'string',
        );
        const meal = findBySlug(data.menuNames, target.meal, (name) => name);
        if (meal && nextShareStep(target, data) === 'dishes') {
          const menuData = await getLocationMenuData(db, location.name, meal, target.date);
          data.categories = menuFoodNames(menuData?.menus[0]?.menu_categories ?? []);
        }
      }
      return resolveShareLink(target, data);
    },
  });

  if (!target) return { status: 'missing', message: "We couldn't open that link.", base: null };
  return query.data ?? { status: 'loading' };
}
