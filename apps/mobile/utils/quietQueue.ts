export type QuietScheduler = {
  after: (ms: number, run: () => void) => () => void;
  nextFrame: (run: () => void) => void;
};

export const QUIET_MS = 300;
export const PER_FRAME = 6;

export const createQuietQueue = (
  scheduler: QuietScheduler,
  quietMs = QUIET_MS,
  perFrame = PER_FRAME,
) => {
  const waiting = new Set<() => void>();
  let cancelQuiet: (() => void) | null = null;
  let draining = false;

  const drain = () => {
    let ran = 0;
    for (const run of waiting) {
      if (ran >= perFrame) break;
      waiting.delete(run);
      run();
      ran += 1;
    }
    if (waiting.size > 0) scheduler.nextFrame(drain);
    else draining = false;
  };

  const startWhenQuiet = () => {
    cancelQuiet?.();
    cancelQuiet = scheduler.after(quietMs, () => {
      cancelQuiet = null;
      if (draining) return;
      draining = true;
      drain();
    });
  };

  return {
    add: (run: () => void) => {
      waiting.add(run);
      startWhenQuiet();
      return () => {
        waiting.delete(run);
      };
    },
    size: () => waiting.size,
  };
};
