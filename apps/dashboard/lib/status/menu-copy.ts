import type { DayHealth } from './menu-health';

const listNames = (names: string[]) => {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

export const describeTodayMenus = (today: DayHealth | null): string => {
  if (!today || today.expected === 0) return 'No dining halls are open today.';
  if (today.complete) {
    if (today.expected === 1) return 'The one dining hall open today has a menu.';
    if (today.expected === 2) return 'Both dining halls open today have menus.';
    return `All ${today.expected} dining halls open today have menus.`;
  }
  if (today.loaded === 0) return 'None of the dining halls open today have a menu yet.';
  return `${today.loaded} of the ${today.expected} dining halls open today ${today.loaded === 1 ? 'has a menu' : 'have menus'}.`;
};

export const closedTodayNote = (closed: string[]) =>
  closed.length === 0
    ? null
    : `${listNames(closed)} ${closed.length === 1 ? 'is' : 'are'} closed today.`;

export const notPostedNote = (missing: string[]) =>
  missing.length === 0
    ? null
    : `UT hasn't posted a menu for ${listNames(missing)} today, so ${missing.length === 1 ? "it's" : "they're"} likely closed for a break or holiday.`;

export const todayMenusNote = (today: DayHealth | null): string | null => {
  if (!today) return null;
  const parts = [closedTodayNote(today.closed), notPostedNote(today.missing)].filter(
    (part): part is string => part !== null,
  );
  return parts.length === 0 ? null : parts.join(' ');
};
