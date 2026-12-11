import { useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';

interface ClockBucket {
  now: Date;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
  appStateSub: NativeEventSubscription | null;
}

const buckets = new Map<number, ClockBucket>();

const getBucket = (intervalMs: number): ClockBucket => {
  let bucket = buckets.get(intervalMs);
  if (!bucket) {
    bucket = { now: new Date(), listeners: new Set(), timer: null, appStateSub: null };
    buckets.set(intervalMs, bucket);
  }
  return bucket;
};

const emit = (bucket: ClockBucket) => {
  bucket.now = new Date();
  for (const listener of bucket.listeners) listener();
};

const subscribe = (intervalMs: number, listener: () => void) => {
  const bucket = getBucket(intervalMs);
  if (bucket.listeners.size === 0) {
    bucket.now = new Date();
    bucket.timer = setInterval(() => emit(bucket), intervalMs);
    bucket.appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') emit(bucket);
    });
  }
  bucket.listeners.add(listener);
  return () => {
    bucket.listeners.delete(listener);
    if (bucket.listeners.size === 0) {
      if (bucket.timer !== null) clearInterval(bucket.timer);
      bucket.timer = null;
      bucket.appStateSub?.remove();
      bucket.appStateSub = null;
    }
  };
};

export const useNow = (intervalMs = 60_000) =>
  useSyncExternalStore(
    (listener) => subscribe(intervalMs, listener),
    () => getBucket(intervalMs).now,
  );
