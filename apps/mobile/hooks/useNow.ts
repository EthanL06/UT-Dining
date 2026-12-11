import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { createSharedClock, type SharedClock } from '~/utils/sharedClock';

const clocks = new Map<number, SharedClock>();

const clockFor = (intervalMs: number) => {
  let clock = clocks.get(intervalMs);
  if (!clock) {
    clock = createSharedClock(intervalMs, (onForeground) =>
      AppState.addEventListener('change', (state) => {
        if (state === 'active') onForeground();
      }),
    );
    clocks.set(intervalMs, clock);
  }
  return clock;
};

export const useNow = (intervalMs = 60_000) => {
  const clock = clockFor(intervalMs);
  return useSyncExternalStore(clock.subscribe, clock.getSnapshot);
};
