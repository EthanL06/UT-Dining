import { menuFileUrl } from '@ut-dining/core';
import { menuFilesSite } from '~/utils/backend';
import { log } from '~/utils/log';

const TIMEOUT_MS = 15_000;

const site = menuFilesSite(process.env.EXPO_PUBLIC_SUPABASE_URL);

const fetchMenuFile = async (path: string): Promise<unknown> => {
  if (!site) throw new Error('No menu files for this backend');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(menuFileUrl(site, path), { signal: controller.signal });
    if (!response.ok) throw new Error(`${path} returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

export const fromMenuFile = async <T>(
  path: string,
  parse: (value: unknown) => T,
  fallback: () => Promise<T>,
): Promise<T> => {
  if (!site) return fallback();
  try {
    return parse(await fetchMenuFile(path));
  } catch (error) {
    log.warn('Menu file did not load, asking Supabase', { path, error: String(error) });
    return fallback();
  }
};
