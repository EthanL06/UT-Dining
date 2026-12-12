import { describe, expect, it } from 'vitest';
import { isDatabaseBusy, retryWhenBusy } from './busy';

const noWait = async () => {};

describe('isDatabaseBusy', () => {
  it('matches the lock errors SQLite reports on iOS', () => {
    expect(isDatabaseBusy(new Error('Error code 5: database is locked'))).toBe(true);
    expect(isDatabaseBusy(new Error('SQLITE_BUSY: cannot commit'))).toBe(true);
    expect(isDatabaseBusy(new Error('disk I/O error'))).toBe(false);
  });
});

describe('retryWhenBusy', () => {
  it('retries a write that hit a lock and returns its result', async () => {
    let calls = 0;
    const result = await retryWhenBusy(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('Error code 5: database is locked');
        return 'saved';
      },
      { wait: noWait },
    );
    expect(result).toBe('saved');
    expect(calls).toBe(3);
  });

  it('gives up after the last attempt', async () => {
    let calls = 0;
    const write = retryWhenBusy(
      async () => {
        calls += 1;
        throw new Error('Error code 5: database is locked');
      },
      { attempts: 3, wait: noWait },
    );
    await expect(write).rejects.toThrow('database is locked');
    expect(calls).toBe(3);
  });

  it('does not retry other errors', async () => {
    let calls = 0;
    const write = retryWhenBusy(
      async () => {
        calls += 1;
        throw new Error('disk I/O error');
      },
      { wait: noWait },
    );
    await expect(write).rejects.toThrow('disk I/O error');
    expect(calls).toBe(1);
  });

  it('waits longer after each failed attempt', async () => {
    const waits: number[] = [];
    let calls = 0;
    await retryWhenBusy(
      async () => {
        calls += 1;
        if (calls < 4) throw new Error('database is locked');
      },
      { delayMs: 100, wait: async (ms) => void waits.push(ms) },
    );
    expect(waits).toEqual([100, 200, 300]);
  });
});
