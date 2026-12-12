import { describe, expect, it } from 'vitest';
import { createQuietQueue, type QuietScheduler } from './quietQueue';

const fakeScheduler = () => {
  let now = 0;
  let timers: { at: number; run: () => void }[] = [];
  let frames: (() => void)[] = [];
  const scheduler: QuietScheduler = {
    after: (ms, run) => {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
    nextFrame: (run) => {
      frames.push(run);
    },
  };
  const advance = (ms: number) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    for (const t of due) t.run();
  };
  const frame = () => {
    const current = frames;
    frames = [];
    for (const run of current) run();
  };
  return { scheduler, advance, frame };
};

describe('createQuietQueue', () => {
  it('waits until nothing new arrives for the quiet time', () => {
    const fake = fakeScheduler();
    const queue = createQuietQueue(fake.scheduler, 300, 2);
    const ran: number[] = [];
    queue.add(() => ran.push(1));
    fake.advance(200);
    queue.add(() => ran.push(2));
    fake.advance(200);
    expect(ran).toEqual([]);
    fake.advance(100);
    expect(ran).toEqual([1, 2]);
  });

  it('spreads the work over frames', () => {
    const fake = fakeScheduler();
    const queue = createQuietQueue(fake.scheduler, 300, 2);
    const ran: number[] = [];
    for (const n of [1, 2, 3, 4, 5]) queue.add(() => ran.push(n));
    fake.advance(300);
    expect(ran).toEqual([1, 2]);
    fake.frame();
    expect(ran).toEqual([1, 2, 3, 4]);
    fake.frame();
    expect(ran).toEqual([1, 2, 3, 4, 5]);
    expect(queue.size()).toBe(0);
  });

  it('skips work that was removed before it ran', () => {
    const fake = fakeScheduler();
    const queue = createQuietQueue(fake.scheduler, 300, 6);
    const ran: number[] = [];
    queue.add(() => ran.push(1));
    const remove = queue.add(() => ran.push(2));
    remove();
    fake.advance(300);
    expect(ran).toEqual([1]);
  });

  it('runs work added while draining', () => {
    const fake = fakeScheduler();
    const queue = createQuietQueue(fake.scheduler, 300, 1);
    const ran: number[] = [];
    queue.add(() => ran.push(1));
    queue.add(() => ran.push(2));
    fake.advance(300);
    queue.add(() => ran.push(3));
    fake.frame();
    fake.frame();
    expect(ran).toEqual([1, 2, 3]);
  });
});
