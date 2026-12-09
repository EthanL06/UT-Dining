import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LIVE_REFRESH_MS, type ReportStatus, type TrafficRequestBody } from '@ut-dining/core';
import {
  type DishLinkAction,
  fetchDishScores,
  fetchFavoriteAlertStatus,
  runDishLinkAction,
} from '~/services/admin/insights';
import { fetchAdminReports, setAdminReportStatus } from '~/services/admin/reports';
import { checkAdminAccess, signInAsAdmin, signOutAdmin } from '~/services/admin/session';
import { fetchServerSettings, saveServerSettings } from '~/services/admin/settings';
import {
  type AdminPlace,
  fetchAdminHealth,
  fetchAdminPlace,
  fetchAdminPlaces,
  fetchAppUsers,
  fetchLive,
  fetchTraffic,
  type PlaceChanges,
  refreshHall,
  saveAdminPlace,
} from '~/services/admin/tools';
import type { SettingsChanges } from '~/utils/adminSettings';

const ACCESS_KEY = ['admin', 'access'];
const HEALTH_KEY = ['admin', 'health'];
const PLACES_KEY = ['admin', 'places'];
const USERS_KEY = ['admin', 'users'];
const TRAFFIC_KEY = ['admin', 'traffic'];
const LIVE_KEY = ['admin', 'live'];
const REPORTS_KEY = ['admin', 'reports'];
const FAVORITE_ALERTS_KEY = ['admin', 'favoriteAlerts'];
const DISH_SCORES_KEY = ['admin', 'dishScores'];
const SERVER_SETTINGS_KEY = ['admin', 'serverSettings'];

export const useAdminAccess = () =>
  useQuery({ queryKey: ACCESS_KEY, queryFn: checkAdminAccess, staleTime: 60_000, retry: false });

export const useAdminSignIn = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signInAsAdmin,
    onSuccess: (access) => queryClient.setQueryData(ACCESS_KEY, access),
  });
};

export const useAdminSignOut = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signOutAdmin,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['admin'] });
      queryClient.setQueryData(ACCESS_KEY, { status: 'none' });
    },
  });
};

export const useAdminHealth = () =>
  useQuery({
    queryKey: HEALTH_KEY,
    queryFn: fetchAdminHealth,
    retry: false,
    refetchInterval: (query) => {
      const scraper = query.state.data?.scraper;
      return scraper?.status === 'ready' && scraper.active ? 10_000 : false;
    },
  });

export const useAdminAppUsers = () =>
  useQuery({ queryKey: USERS_KEY, queryFn: fetchAppUsers, retry: false, staleTime: 60_000 });

export const useRefreshHall = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshHall,
    onSettled: () => queryClient.invalidateQueries({ queryKey: HEALTH_KEY }),
  });
};

export const useAdminPlaces = () =>
  useQuery({ queryKey: PLACES_KEY, queryFn: fetchAdminPlaces, retry: false });

export const useAdminPlace = (id: string) =>
  useQuery({
    queryKey: [...PLACES_KEY, id],
    queryFn: () => fetchAdminPlace(id),
    retry: false,
  });

export const useSaveAdminPlace = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: PlaceChanges) => saveAdminPlace(id, changes),
    onSuccess: (place: AdminPlace) => {
      queryClient.setQueryData([...PLACES_KEY, id], place);
      return queryClient.invalidateQueries({ queryKey: PLACES_KEY, exact: true });
    },
  });
};

export const useAdminReports = (status: ReportStatus) =>
  useQuery({
    queryKey: [...REPORTS_KEY, status],
    queryFn: () => fetchAdminReports(status),
    retry: false,
  });

export const useSetAdminReportStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: number[]; status: ReportStatus }) =>
      setAdminReportStatus(ids, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REPORTS_KEY }),
  });
};

export const useAdminFavoriteAlerts = () =>
  useQuery({
    queryKey: FAVORITE_ALERTS_KEY,
    queryFn: fetchFavoriteAlertStatus,
    retry: false,
    staleTime: 60_000,
  });

export const useAdminDishScores = () =>
  useQuery({
    queryKey: DISH_SCORES_KEY,
    queryFn: fetchDishScores,
    retry: false,
    staleTime: 60_000,
  });

export const useDishLinkAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: DishLinkAction) => runDishLinkAction(action),
    onSettled: () => queryClient.invalidateQueries({ queryKey: DISH_SCORES_KEY }),
  });
};

export const useAdminLive = () =>
  useQuery({
    queryKey: LIVE_KEY,
    queryFn: fetchLive,
    retry: false,
    staleTime: LIVE_REFRESH_MS,
    refetchInterval: LIVE_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

export const useAdminTraffic = (body: TrafficRequestBody) =>
  useQuery({
    queryKey: [...TRAFFIC_KEY, body],
    queryFn: () => fetchTraffic(body),
    retry: false,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

export const useAdminServerSettings = () =>
  useQuery({ queryKey: SERVER_SETTINGS_KEY, queryFn: fetchServerSettings, retry: false });

export const useSaveServerSettings = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: SettingsChanges) => saveServerSettings(id, changes),
    onSuccess: (settings) => {
      queryClient.setQueryData(SERVER_SETTINGS_KEY, settings);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: DISH_SCORES_KEY }),
        queryClient.invalidateQueries({ queryKey: ['appInformation'] }),
      ]);
    },
  });
};
