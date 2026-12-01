import { addDaysToDate, createDateFromString, formatDateForAPI } from './date';

export const MENU_DAY_OFFSETS = [-2, -1, 0, 1, 2, 3] as const;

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
