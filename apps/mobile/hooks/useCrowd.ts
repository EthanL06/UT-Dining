import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CrowdNowRow, CurveRow } from '@ut-dining/core';
import { useCallback } from 'react';
import { fetchCrowdCurve, fetchCrowdNow } from '~/services/crowd/crowd';
import type { Loaded } from '~/utils/crowdView';
import { useFeatureEnabled } from './useFeatureSwitches';

const CROWD_NOW_KEY = ['crowd', 'now'] as const;

const toLoaded = <T>(query: { status: 'pending' | 'error' | 'success'; data: T | undefined }) =>
  (query.status === 'success' && query.data !== undefined
    ? { status: 'success', data: query.data }
    : { status: query.status === 'error' ? 'error' : 'pending' }) as Loaded<T>;

export const useCrowdNow = () => {
  const enabled = useFeatureEnabled('crowd_levels');
  const query = useQuery({
    queryKey: CROWD_NOW_KEY,
    queryFn: fetchCrowdNow,
    enabled,
    staleTime: 2 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
  return { enabled, rows: toLoaded<readonly CrowdNowRow[]>(query) };
};

export const useCrowdCurve = (locationId: string | null) => {
  const enabled = useFeatureEnabled('crowd_levels');
  const query = useQuery({
    queryKey: ['crowd', 'curve', locationId],
    queryFn: () => fetchCrowdCurve(locationId ?? ''),
    enabled: enabled && locationId !== null,
    staleTime: 60 * 60_000,
    retry: 1,
  });
  return toLoaded<readonly CurveRow[]>(query);
};

export const useRefreshCrowdNow = () => {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries({ queryKey: CROWD_NOW_KEY }), [client]);
};
