import type { MenuCalendarDay } from './menu-calendar.ts';

export const MENU_FILES_PATH = '/api/menus/v1';

export const menuCalendarFilePath = () => `${MENU_FILES_PATH}/calendar.json`;

export const menuDayFilePath = (date: string) => `${MENU_FILES_PATH}/days/${date}.json`;

export const menuFileUrl = (siteUrl: string, path: string) => {
  let end = siteUrl.length;
  while (end > 0 && siteUrl[end - 1] === '/') end -= 1;
  return `${siteUrl.slice(0, end)}${path}`;
};

export interface MenuFilesPlan {
  reuse: string[];
  fetch: string[];
}

export const planMenuFiles = ({
  fresh,
  live,
}: {
  fresh: readonly MenuCalendarDay[];
  live: readonly MenuCalendarDay[] | null;
}): MenuFilesPlan => {
  const liveVersions = new Map((live ?? []).map((day) => [day.date, day.version]));
  const plan: MenuFilesPlan = { reuse: [], fetch: [] };
  for (const day of fresh) {
    if (liveVersions.get(day.date) === day.version) plan.reuse.push(day.date);
    else plan.fetch.push(day.date);
  }
  return plan;
};
