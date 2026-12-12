import {
  addDaysToDateKey,
  type LoadedMenuDays,
  type MenuCalendarDay,
  type MenuDayVersions,
} from '@ut-dining/core';

const MENU_DAY_OFFSETS = [-2, -1, 0, 1, 2, 3] as const;

export const menuDays = (today: string): string[] => {
  return MENU_DAY_OFFSETS.map((offset) => addDaysToDateKey(today, offset));
};

export const prefetchOrder = (days: readonly string[], current: string): string[] => {
  const index = days.indexOf(current);
  if (index === -1) return days.filter((day) => day !== current);
  return days
    .map((day, position) => ({ day, distance: Math.abs(position - index), position }))
    .filter(({ day }) => day !== current)
    .sort((a, b) => a.distance - b.distance || b.position - a.position)
    .map(({ day }) => day);
};

export const nearbyCachedDays = (
  targetDate: string,
  cachedDates: ReadonlySet<string> | null | undefined,
): string[] => {
  const around = prefetchOrder(menuDays(targetDate), targetDate);
  return cachedDates ? around.filter((day) => cachedDates.has(day)) : around;
};

export const MENU_STRIP_DAYS_BACK = 120;

export type MenuStrip = {
  dates: string[];
  muted: Set<string>;
  hasEarlier: boolean;
};

export const menuStripDays = ({
  today,
  selectedDate,
  calendar,
  locationId,
  daysBack,
}: {
  today: string;
  selectedDate: string;
  calendar: readonly MenuCalendarDay[] | null;
  locationId: string | null;
  daysBack: number;
}): MenuStrip => {
  const window = menuDays(today);
  if (calendar === null || calendar.length === 0) {
    return { dates: window, muted: new Set(), hasEarlier: false };
  }
  const first = calendar[0].date;
  const last = calendar[calendar.length - 1].date;
  const backLimit = addDaysToDateKey(today, -daysBack);
  const earliest = [first, backLimit].sort().at(-1) ?? first;
  const start = [window[0], selectedDate, earliest].sort()[0];
  const end = [window[window.length - 1], selectedDate, last].sort().at(-1) ?? last;
  const dates: string[] = [];
  for (let day = start; day <= end; day = addDaysToDateKey(day, 1)) dates.push(day);
  const byDate = new Map(calendar.map((day) => [day.date, day]));
  const muted = new Set(
    dates.filter((date) => {
      const day = byDate.get(date);
      return !day || (locationId !== null && !day.locations.includes(locationId));
    }),
  );
  return { dates, muted, hasEarlier: first < start };
};

export interface AdjacentUncachedDay {
  date: string;
  version: string;
}

export const adjacentUncachedDays = ({
  calendar,
  targetDate,
  locationId,
  synced,
  loaded,
  cachedDates,
  limit = 2,
}: {
  calendar: readonly MenuCalendarDay[] | null;
  targetDate: string;
  locationId: string | null;
  synced: MenuDayVersions;
  loaded: LoadedMenuDays;
  cachedDates?: ReadonlySet<string> | null;
  limit?: number;
}): AdjacentUncachedDay[] => {
  if (!calendar || calendar.length === 0 || !locationId || limit <= 0) return [];
  const available = calendar.filter(
    (day) =>
      day.date !== targetDate &&
      day.locations.includes(locationId) &&
      !(
        (cachedDates === undefined || cachedDates === null || cachedDates.has(day.date)) &&
        (day.date in synced || loaded[day.date]?.version === day.version)
      ),
  );
  if (available.length === 0) return [];

  let nextAfter: MenuCalendarDay | undefined;
  let prevBefore: MenuCalendarDay | undefined;
  const after: MenuCalendarDay[] = [];
  const before: MenuCalendarDay[] = [];
  for (const day of available) {
    if (day.date > targetDate) after.push(day);
    else before.push(day);
  }
  before.reverse();

  const picked: AdjacentUncachedDay[] = [];
  let ai = 0;
  let bi = 0;
  while (picked.length < limit && (ai < after.length || bi < before.length)) {
    nextAfter = after[ai];
    prevBefore = before[bi];
    if (nextAfter && picked.length < limit) {
      picked.push({ date: nextAfter.date, version: nextAfter.version });
      ai += 1;
    }
    if (prevBefore && picked.length < limit) {
      picked.push({ date: prevBefore.date, version: prevBefore.version });
      bi += 1;
    }
  }
  return picked;
};
