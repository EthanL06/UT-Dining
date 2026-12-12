import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSharedClock } from './sharedClock';

const foreground = () => {
  const handlers = new Set<() => void>();
  return {
    listen: (handler: () => void) => {
      handlers.add(handler);
      return { remove: () => handlers.delete(handler) };
    },
    fire: () => {
      for (const handler of handlers) handler();
    },
    count: () => handlers.size,
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-03T12:00:00-06:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createSharedClock', () => {
  it('keeps the same snapshot when the last listener leaves and a new one joins', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    const before = clock.getSnapshot();

    const unsubscribe = clock.subscribe(() => {});
    unsubscribe();
    clock.subscribe(() => {});

    expect(clock.getSnapshot()).toBe(before);
  });

  it('ticks every listener once per interval with one timer', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    const first = vi.fn();
    const second = vi.fn();
    clock.subscribe(first);
    clock.subscribe(second);

    vi.advanceTimersByTime(60_000);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
    expect(app.count()).toBe(1);
    expect(clock.getSnapshot().toISOString()).toBe('2026-12-03T18:01:00.000Z');
  });

  it('refreshes when the app comes back to the foreground', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    const listener = vi.fn();
    clock.subscribe(listener);
    vi.setSystemTime(new Date('2026-12-03T12:00:30-06:00'));

    app.fire();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(clock.getSnapshot().toISOString()).toBe('2026-12-03T18:00:30.000Z');
  });

  it('stops the timer and foreground listener when nobody listens', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    const unsubscribe = clock.subscribe(() => {});

    unsubscribe();

    expect(vi.getTimerCount()).toBe(0);
    expect(app.count()).toBe(0);
  });

  it('reads the current time when the clock jumps, without waiting for the next tick', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    clock.subscribe(() => {});
    vi.setSystemTime(new Date('2026-12-03T23:59:00-06:00'));

    const first = clock.getSnapshot();

    expect(first.toISOString()).toBe('2026-12-04T05:59:00.000Z');
    expect(clock.getSnapshot()).toBe(first);
  });

  it('catches up when it starts again after a long pause', () => {
    const app = foreground();
    const clock = createSharedClock(60_000, app.listen);
    const before = clock.getSnapshot();
    vi.setSystemTime(new Date('2026-12-03T13:00:00-06:00'));

    clock.subscribe(() => {});

    expect(clock.getSnapshot()).not.toBe(before);
    expect(clock.getSnapshot().toISOString()).toBe('2026-12-03T19:00:00.000Z');
  });
});
