import type { MenuCalendarDay } from '@ut-dining/core';
import { addDaysToDate, createDateFromString, formatDateForAPI } from './date';

const MENU_DAY_OFFSETS = [-2, -1, 0, 1, 2, 3] as const;

export const menuDays = (today: string): string[] => {
  const start = createDateFromString(today);
  return MENU_DAY_OFFSETS.map((offset) => formatDateForAPI(addDaysToDate(start, offset)));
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

export const MENU_STRIP_DAYS_BACK = 120;

const shiftDay = (date: string, days: number) =>
  formatDateForAPI(addDaysToDate(createDateFromString(date), days));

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
  const backLimit = shiftDay(today, -daysBack);
  const earliest = [first, backLimit].sort().at(-1) ?? first;
  const start = [window[0], selectedDate, earliest].sort()[0];
  const end = [window[window.length - 1], selectedDate, last].sort().at(-1) ?? last;
  const dates: string[] = [];
  for (let day = start; day <= end; day = shiftDay(day, 1)) dates.push(day);
  const byDate = new Map(calendar.map((day) => [day.date, day]));
  const muted = new Set(
    dates.filter((date) => {
      const day = byDate.get(date);
      return !day || (locationId !== null && !day.locations.includes(locationId));
    }),
  );
  return { dates, muted, hasEarlier: first < start };
};
