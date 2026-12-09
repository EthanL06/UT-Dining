import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { DiningEventRow } from '@ut-dining/core';
import { useCallback, useMemo } from 'react';
import { fetchDiningEvents, readCachedEvents } from '~/services/events/events';
import { useQaEventsStore } from '~/store/useQaEventsStore';
import type { Loaded } from '~/utils/crowdView';
import { sampleEvents } from '~/utils/sampleEvents';
import { useEventPlaces } from './useEventPlaces';
import { useFeatureEnabled } from './useFeatureSwitches';

const EVENTS_KEY = ['dining-events'] as const;

export const useDiningEvents = (): {
  enabled: boolean;
  events: Loaded<readonly DiningEventRow[]>;
} => {
  const enabled = useFeatureEnabled('dining_events');
  const sample = useQaEventsStore((state) => state.sample);
  const places = useEventPlaces();
  const cached = useMemo(() => readCachedEvents(), []);
  const query = useQuery({
    queryKey: EVENTS_KEY,
    queryFn: fetchDiningEvents,
    enabled: enabled && !sample,
    initialData: cached?.rows,
    initialDataUpdatedAt: cached?.at,
    staleTime: 30 * 60_000,
    refetchInterval: 60 * 60_000,
    retry: 1,
  });
  const samples = useMemo(
    () => (sample ? sampleEvents(new Date(), places) : null),
    [sample, places],
  );
  if (samples) return { enabled, events: { status: 'success', data: samples } };
  if (query.data !== undefined) return { enabled, events: { status: 'success', data: query.data } };
  return { enabled, events: { status: query.status === 'error' ? 'error' : 'pending' } };
};

export const useRefreshDiningEvents = () => {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries({ queryKey: EVENTS_KEY }), [client]);
};
