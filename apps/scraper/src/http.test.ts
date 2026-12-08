import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from './http.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const respond = (outcomes: (number | Error)[]) => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    calls.push(url);
    const outcome = outcomes[Math.min(calls.length - 1, outcomes.length - 1)];
    if (outcome instanceof Error) throw outcome;
    return new Response(outcome === 200 ? 'page' : 'error', { status: outcome });
  });
  return calls;
};

const run = async <T>(promise: Promise<T>) => {
  const settled = promise.then(
    (value) => ({ value }),
    (error: Error) => ({ error }),
  );
  await vi.runAllTimersAsync();
  return settled;
};

describe('createClient', () => {
  it('returns the page and counts the request and bytes', async () => {
    respond([200]);
    const http = createClient({ concurrency: 2 });

    expect(await http.get('https://example.test/a')).toBe('page');
    expect(http.stats).toEqual({ requests: 1, retries: 0, bytes: 4 });
  });

  it('retries a failed request with backoff and then succeeds', async () => {
    vi.useFakeTimers();
    const calls = respond([503, new Error('socket hang up'), 200]);
    const http = createClient({ concurrency: 1 });

    expect(await run(http.get('https://example.test/a'))).toEqual({ value: 'page' });
    expect(calls).toHaveLength(3);
    expect(http.stats.retries).toBe(2);
  });

  it('gives up after the last retry with the last error', async () => {
    vi.useFakeTimers();
    const calls = respond([500]);
    const http = createClient({ concurrency: 1, retries: 2 });

    const result = await run(http.get('https://example.test/a'));

    expect(result).toEqual({ error: new Error('HTTP 500 for https://example.test/a') });
    expect(calls).toHaveLength(3);
  });

  it('never runs more requests at once than its concurrency', async () => {
    let active = 0;
    let peak = 0;
    const pending: (() => void)[] = [];
    vi.stubGlobal('fetch', async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise<void>((resolve) => {
        pending.push(resolve);
      });
      active--;
      return new Response('page', { status: 200 });
    });
    const http = createClient({ concurrency: 3 });

    const all = Promise.all(
      Array.from({ length: 10 }, (_, i) => http.get(`https://example.test/${i}`)),
    );
    for (let completed = 0; completed < 10; completed++) {
      while (pending.length === 0) await Promise.resolve();
      expect(active).toBeLessThanOrEqual(3);
      pending.shift()?.();
    }
    await all;

    expect(peak).toBe(3);
  });
});
