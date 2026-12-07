const MENU_FILES_PATH = '/api/menus/v1';

export const menuCalendarFilePath = () => `${MENU_FILES_PATH}/calendar.json`;

export const menuDayFilePath = (date: string) => `${MENU_FILES_PATH}/days/${date}.json`;

export const menuFileUrl = (siteUrl: string, path: string) => {
  let end = siteUrl.length;
  while (end > 0 && siteUrl[end - 1] === '/') end -= 1;
  return `${siteUrl.slice(0, end)}${path}`;
};

export const upcomingDaysFirst = <T extends { date: string }>(
  days: readonly T[],
  today: string,
) => {
  const upcoming = days.filter((day) => day.date >= today);
  const past = days.filter((day) => day.date < today);
  return [
    ...upcoming.sort((a, b) => a.date.localeCompare(b.date)),
    ...past.sort((a, b) => b.date.localeCompare(a.date)),
  ];
};
