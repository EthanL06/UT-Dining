import type { MenuDayVersions } from './menu-sync.ts';

export interface MenuCalendarDay {
  date: string;
  version: string;
  locations: string[];
}

export interface LoadedMenuDay {
  version: string;
  at: number;
}

export type LoadedMenuDays = Record<string, LoadedMenuDay>;

export type MenuDaySource =
  | { kind: 'cache' }
  | { kind: 'download'; version: string }
  | { kind: 'checking' }
  | { kind: 'none' };

export const MAX_LOADED_MENU_DAYS = 14;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const isCalendarDay = (value: unknown): value is MenuCalendarDay => {
  if (typeof value !== 'object' || value === null) return false;
  const day = value as Record<string, unknown>;
  return (
    typeof day.date === 'string' &&
    DATE_KEY.test(day.date) &&
    typeof day.version === 'string' &&
    (day.locations === null ||
      (Array.isArray(day.locations) &&
        day.locations.every((location) => typeof location === 'string')))
  );
};

export const parseMenuCalendar = (value: unknown): MenuCalendarDay[] => {
  if (!Array.isArray(value)) throw new Error('Menu calendar is not a list');
  return value
    .filter(isCalendarDay)
    .map((day) => ({ date: day.date, version: day.version, locations: day.locations ?? [] }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

export const menuDaySource = ({
  date,
  locationId,
  synced,
  calendar,
  loaded,
  cached = true,
}: {
  date: string;
  locationId: string | null;
  synced: MenuDayVersions;
  calendar: readonly MenuCalendarDay[] | null;
  loaded: LoadedMenuDays;
  cached?: boolean | null;
}): MenuDaySource => {
  if (calendar === null) return { kind: 'cache' };
  const day = calendar.find((entry) => entry.date === date);
  if (!day) return date in synced ? { kind: 'cache' } : { kind: 'none' };
  if (locationId !== null && !day.locations.includes(locationId)) return { kind: 'none' };
  if (cached === false) return { kind: 'download', version: day.version };
  if (cached === null) return { kind: 'checking' };
  if (date in synced) return { kind: 'cache' };
  if (loaded[date]?.version === day.version) return { kind: 'cache' };
  return { kind: 'download', version: day.version };
};

export const loadedMenuDaysToKeep = (
  loaded: LoadedMenuDays,
  calendar: readonly MenuCalendarDay[] | null,
  max = MAX_LOADED_MENU_DAYS,
): string[] => {
  const known = calendar === null ? null : new Set(calendar.map((day) => day.date));
  return Object.entries(loaded)
    .filter(([date]) => known === null || known.has(date))
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, max)
    .map(([date]) => date)
    .sort();
};

export const loadedMenuDaysInCache = (
  kept: readonly string[],
  cachedDates: readonly string[],
): string[] => {
  const cached = new Set(cachedDates);
  return kept.filter((date) => cached.has(date));
};
