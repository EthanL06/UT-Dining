import fallback from '@/content/dining-halls.json';
import { changelogSource } from '@/lib/changelog';
import { log } from '@/lib/log';
import type { DiningHall } from './hours';

export const DINING_HALLS_REVALIDATE_SECONDS = 3600;

export async function getDiningHalls(): Promise<DiningHall[]> {
  const source = changelogSource();
  if (!source) return fallback as DiningHall[];
  const params = new URLSearchParams({
    select:
      'name,address,regular_service_hours,meal_times,methods_of_payment,location_type!inner(name)',
    'location_type.name': 'eq.Dining Hall',
    order: 'name',
  });
  try {
    const res = await fetch(`${source.url}/rest/v1/location?${params}`, {
      headers: { apikey: source.key, Authorization: `Bearer ${source.key}` },
      next: { revalidate: DINING_HALLS_REVALIDATE_SECONDS, tags: ['dining-halls'] },
    });
    if (!res.ok) {
      log.warn(`Dining hall fetch failed with ${res.status}, using content/dining-halls.json`);
      return fallback as DiningHall[];
    }
    const rows = (await res.json()) as DiningHall[];
    return rows.length > 0 ? rows : (fallback as DiningHall[]);
  } catch (error) {
    log.warn('Dining hall fetch failed, using content/dining-halls.json', error);
    return fallback as DiningHall[];
  }
}
