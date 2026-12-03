import type { DaySchedule, MealTime, Weekday } from '@ut-dining/core';
import { log } from '@/lib/log';

export type MenuSource = { url: string; key: string };

export type Place = {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  kind: 'dining-hall' | 'other';
  regular_service_hours: Partial<Record<Weekday, Partial<DaySchedule>>> | null;
  meal_times: MealTime[] | null;
  force_close: boolean | null;
};

type PlaceRow = {
  id: string;
  name: string;
  colloquial_name: string | null;
  regular_service_hours: Place['regular_service_hours'];
  meal_times: MealTime[] | null;
  force_close: boolean | null;
  display_order: number | null;
  location_type: { name: string | null } | null;
};

export function menuSource(): MenuSource | null {
  const url = process.env.WEBSITE_SUPABASE_URL;
  const key = process.env.WEBSITE_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function toPlace(row: PlaceRow): Place {
  const shortName = row.colloquial_name?.trim() || row.name;
  return {
    id: row.id,
    name: row.name,
    shortName,
    slug: slugify(row.name),
    kind: row.location_type?.name === 'Dining Hall' ? 'dining-hall' : 'other',
    regular_service_hours: row.regular_service_hours,
    meal_times: row.meal_times,
    force_close: row.force_close,
  };
}

export async function getMenuPlaces(source: MenuSource | null): Promise<Place[]> {
  if (!source) return [];
  const select =
    'id,name,colloquial_name,regular_service_hours,meal_times,force_close,display_order,location_type(name)';
  try {
    const res = await fetch(
      `${source.url}/rest/v1/location?select=${select}&has_menus=eq.true&order=display_order.asc`,
      {
        headers: { apikey: source.key, Authorization: `Bearer ${source.key}` },
        next: { revalidate: 300, tags: ['places'] },
      },
    );
    if (!res.ok) {
      log.warn(`Places fetch failed with ${res.status}`);
      return [];
    }
    return ((await res.json()) as PlaceRow[]).map(toPlace);
  } catch (error) {
    log.warn('Places fetch failed', error);
    return [];
  }
}
