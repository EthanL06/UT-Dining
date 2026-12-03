import { useQuery, useQueryClient } from '@tanstack/react-query';
import { menuDaySource } from '@ut-dining/core';
import { useEffect } from 'react';
import { downloadMenuDay, hasLocationMenuOnDate } from '~/services/database/database';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import type { MenuDayDownloadState } from '~/utils/menuList';
import { useDatabase } from './useDatabase';
import { useLocationDetails } from './useLocationDetails';
import { useMenuCalendar } from './useMenuCalendar';

export const MENU_DAY_DOWNLOAD_KEY = 'menuDayDownload';
const MENU_DAY_CACHED_KEY = 'menuDayCached';

export function useMenuDayDownload(location: string, date: string): MenuDayDownloadState {
  const queryClient = useQueryClient();
  const db = useDatabase();
  const { locationData } = useLocationDetails(location);
  const locationId = locationData?.id ?? null;
  const cached = useQuery({
    queryKey: [MENU_DAY_CACHED_KEY, locationId, date],
    queryFn: () => (locationId === null ? false : hasLocationMenuOnDate(db, locationId, date)),
    enabled: locationId !== null,
  });
  const synced = useDataSyncStore((state) => state.menuDayVersions);
  const calendar = useMenuCalendar();
  const loaded = useMenuCalendarStore((state) => state.loaded);
  const source = menuDaySource({
    date,
    locationId,
    synced,
    calendar,
    loaded,
    cached: cached.data ?? null,
  });
  const version = source.kind === 'download' ? source.version : null;

  const query = useQuery({
    queryKey: [MENU_DAY_DOWNLOAD_KEY, date, version],
    queryFn: async () => {
      if (version === null) return null;
      await downloadMenuDay(date);
      useMenuCalendarStore.getState().markLoaded(date, version);
      await queryClient.invalidateQueries({
        predicate: (entry) =>
          ['menuNames', 'menuData', MENU_DAY_CACHED_KEY].includes(String(entry.queryKey[0])) &&
          entry.queryKey.includes(date),
      });
      return version;
    },
    enabled: version !== null && locationData !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });

  const removedSinceDownload =
    version !== null && query.isSuccess && cached.dataUpdatedAt > query.dataUpdatedAt;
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
      return query.isSuccess && !query.isFetching && !removedSinceDownload
        ? 'no-menu'
        : 'downloading';
  }
}
