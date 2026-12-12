const BUSY_MESSAGE = /database is locked|database table is locked|SQLITE_BUSY|SQLITE_LOCKED/i;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const isDatabaseBusy = (error: unknown) =>
  BUSY_MESSAGE.test(error instanceof Error ? error.message : String(error));

interface RetryOptions {
  attempts?: number;
  delayMs?: number;
  wait?: (ms: number) => Promise<void>;
}

export const retryWhenBusy = async <T>(
  task: () => Promise<T>,
  { attempts = 4, delayMs = 250, wait = sleep }: RetryOptions = {},
): Promise<T> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= attempts || !isDatabaseBusy(error)) throw error;
      await wait(delayMs * attempt);
    }
  }
};
