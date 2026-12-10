import type { SupabaseClient } from '@supabase/supabase-js';
import { CENTRAL_TIME_ZONE } from '@ut-dining/core';
import type { Database } from '@ut-dining/supabase';
import type { Health } from './menu-health';

export type PlaceHoursCheck =
  | { kind: 'unavailable' }
  | { kind: 'checked'; checkedAt: string; unchecked: string[] };

export interface PlaceHoursStatus {
  health: Health;
  description: string;
}

const STALE_AFTER_MS = 36 * 3_600_000;
const NAMES_SHOWN = 3;

const listNames = (names: string[]) =>
  names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

const formatCheckedDay = (value: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: CENTRAL_TIME_ZONE,
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));

export const describePlaceHours = (check: PlaceHoursCheck, now: number): PlaceHoursStatus => {
  switch (check.kind) {
    case 'unavailable':
      return { health: 'unknown', description: "We couldn't check place hours just now." };
    case 'checked': {
      if (now - Date.parse(check.checkedAt) > STALE_AFTER_MS) {
        return {
          health: 'degraded',
          description: `We last checked restaurant and food truck hours on ${formatCheckedDay(check.checkedAt)}.`,
        };
      }
      const names = [...new Set(check.unchecked)];
      if (names.length === 0) {
        return {
          health: 'operational',
          description: 'Restaurant, café and food truck hours are up to date.',
        };
      }
      return {
        health: 'degraded',
        description:
          names.length > NAMES_SHOWN
            ? `Hours for ${names.length} places might be out of date.`
            : `Hours for ${listNames(names)} might be out of date.`,
      };
    }
  }
};

export const getPlaceHoursCheck = async (
  supabase: SupabaseClient<Database>,
): Promise<PlaceHoursCheck> => {
  const { data, error } = await supabase
    .from('place_sync_status')
    .select('checked_at, unchecked_places')
    .eq('id', 'places')
    .maybeSingle();
  if (error || !data) return { kind: 'unavailable' };
  return { kind: 'checked', checkedAt: data.checked_at, unchecked: data.unchecked_places };
};
