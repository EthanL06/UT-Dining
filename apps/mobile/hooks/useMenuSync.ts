import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { flushDishVotes } from '~/services/ratings/ratings';
import { syncMenuData } from '~/utils/queries';
import { MENU_DAY_DOWNLOAD_KEY } from './useMenuDayDownload';

export const MENU_SYNC_QUERY_KEY = ['menuSync'];

const SYNC_CHECK_INTERVAL_MS = 30 * 60 * 1000;

const refreshLocalQueries = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] !== 'menuSync' && query.queryKey[0] !== MENU_DAY_DOWNLOAD_KEY,
  });

export const forceMenuSync = async (queryClient: QueryClient) => {
  await syncMenuData({ force: true, onCacheChange: () => refreshLocalQueries(queryClient) });
  queryClient.setQueryData(MENU_SYNC_QUERY_KEY, true);
};

export function useMenuSync() {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: MENU_SYNC_QUERY_KEY,
    queryFn: () => {
      void flushDishVotes();
      return syncMenuData({ onCacheChange: () => refreshLocalQueries(queryClient) });
    },
    networkMode: 'online',
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: SYNC_CHECK_INTERVAL_MS,
  });
}
