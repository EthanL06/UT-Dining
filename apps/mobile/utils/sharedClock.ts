type Listener = () => void;

export type ForegroundListener = (onForeground: Listener) => { remove: () => void };

export interface SharedClock {
  subscribe: (listener: Listener) => () => void;
  getSnapshot: () => Date;
}

export const createSharedClock = (
  intervalMs: number,
  listenForeground: ForegroundListener,
): SharedClock => {
  let now = new Date();
  const listeners = new Set<Listener>();
  let stop: (() => void) | null = null;

  const tick = () => {
    now = new Date();
    for (const listener of listeners) listener();
  };

  const start = () => {
    if (Date.now() - now.getTime() >= intervalMs) now = new Date();
    const timer = setInterval(tick, intervalMs);
    const foreground = listenForeground(tick);
    return () => {
      clearInterval(timer);
      foreground.remove();
    };
  };

  return {
    subscribe: (listener) => {
      if (listeners.size === 0) stop = start();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    getSnapshot: () => now,
  };
};
