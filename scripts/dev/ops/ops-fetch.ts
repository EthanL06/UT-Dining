import type { SourceResult } from './alert-rules.ts';
import { env } from './github.ts';

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export const missing = (names: string[]) => names.filter((name) => !env(name));

export const failed = (detail: string): SourceResult<never> => ({ status: 'failed', detail });

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const shortBody = (text: string) => text.replace(/\s+/g, ' ').slice(0, 200);

const RETRY_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export const RETRY_DELAYS_MS = [15_000, 60_000];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type FetchResult = { ok: true; data: unknown } | { ok: false; detail: string; retry: boolean };

const fetchOnce = async (url: string, init: RequestInit): Promise<FetchResult> => {
  try {
    const response = await fetch(url, init);
    const text = await response.text();
    if (!response.ok) {
      return {
        ok: false,
        detail: `HTTP ${response.status}: ${shortBody(text)}`,
        retry: RETRY_STATUSES.has(response.status),
      };
    }
    return { ok: true, data: text.trim() ? JSON.parse(text) : null };
  } catch (error) {
    return { ok: false, detail: errorText(error), retry: !(error instanceof SyntaxError) };
  }
};

export const fetchJson = async (
  url: string,
  init: RequestInit = {},
  delays: number[] = RETRY_DELAYS_MS,
): Promise<{ ok: true; data: unknown } | { ok: false; detail: string }> => {
  let result = await fetchOnce(url, init);
  for (const delay of delays) {
    if (result.ok || !result.retry) break;
    await wait(delay);
    result = await fetchOnce(url, init);
  }
  if (result.ok) return result;
  const tries = delays.length + 1;
  return {
    ok: false,
    detail: result.retry ? `${result.detail} (failed ${tries} tries)` : result.detail,
  };
};

export const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

export const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const asNumber = (value: unknown): number | null => {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
};
