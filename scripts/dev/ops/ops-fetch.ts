import type { SourceResult } from './alert-rules.ts';
import { env } from './github.ts';

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export const missing = (names: string[]) => names.filter((name) => !env(name));

export const failed = (detail: string): SourceResult<never> => ({ status: 'failed', detail });

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const shortBody = (text: string) => text.replace(/\s+/g, ' ').slice(0, 200);

export const fetchJson = async (
  url: string,
  init: RequestInit = {},
): Promise<{ ok: true; data: unknown } | { ok: false; detail: string }> => {
  try {
    const response = await fetch(url, init);
    const text = await response.text();
    if (!response.ok) return { ok: false, detail: `HTTP ${response.status}: ${shortBody(text)}` };
    return { ok: true, data: text.trim() ? JSON.parse(text) : null };
  } catch (error) {
    return { ok: false, detail: errorText(error) };
  }
};

export const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

export const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

export const asNumber = (value: unknown): number | null => {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
};
