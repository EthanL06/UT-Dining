import { useQuery, useQueryClient } from '@tanstack/react-query';
import { menuDaySource } from '@ut-dining/core';
import { downloadMenuDay } from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import type { MenuDayDownloadState } from '~/utils/menuList';
import { useLocationDetails } from './useLocationDetails';
import { useMenuCalendar } from './useMenuCalendar';

export const MENU_DAY_DOWNLOAD_KEY = 'menuDayDownload';

export function useMenuDayDownload(location: string, date: string): MenuDayDownloadState {
  const queryClient = useQueryClient();
  const { locationData } = useLocationDetails(location);
  const synced = useDataSyncStore((state) => state.menuDayVersions);
  const calendar = useMenuCalendar();
  const loaded = useMenuCalendarStore((state) => state.loaded);
  const source = menuDaySource({
    date,
    locationId: locationData?.id ?? null,
    synced,
    calendar,
    loaded,
  });
  const version = source.kind === 'download' ? source.version : null;

  const query = useQuery({
    queryKey: [MENU_DAY_DOWNLOAD_KEY, date, version],
    queryFn: async () => {
      if (version === null) return null;
      await downloadMenuDay(date);
      useMenuCalendarStore.getState().markLoaded(date, version);
      await queryClient.invalidateQueries({
        predicate: (cached) =>
          (cached.queryKey[0] === 'menuNames' || cached.queryKey[0] === 'menuData') &&
          cached.queryKey.includes(date),
      });
      return version;
    },
    enabled: version !== null && locationData !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });

  switch (source.kind) {
    case 'cache':
      return 'ready';
    case 'none':
      return 'no-menu';
    case 'download':
      return query.isError ? 'failed' : 'downloading';
  }
}
