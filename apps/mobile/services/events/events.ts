import type { DiningEventRow } from '@ut-dining/core';
import { miscStorage } from '~/store/misc-storage';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';

const CACHE_KEY = 'dining-events-cache';
const COLUMNS =
  'slug, title, description, starts_at, ends_at, all_day, location_text, location_ids, image_url, image_alt, source_url, calendar_url';

export interface CachedEvents {
  at: number;
  rows: DiningEventRow[];
}

export const readCachedEvents = (): CachedEvents | undefined => {
  const raw = miscStorage.getString(CACHE_KEY);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Partial<CachedEvents>;
    return typeof parsed.at === 'number' && Array.isArray(parsed.rows)
      ? { at: parsed.at, rows: parsed.rows }
      : undefined;
  } catch (error) {
    log.warn('Could not read saved events', { error });
    return undefined;
  }
};

export const fetchDiningEvents = async (): Promise<DiningEventRow[]> => {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { data, error } = await supabase
    .from('dining_events')
    .select(COLUMNS)
    .gte('ends_at', since)
    .order('starts_at');
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  miscStorage.set(CACHE_KEY, JSON.stringify({ at: Date.now(), rows } satisfies CachedEvents));
  return rows;
};
