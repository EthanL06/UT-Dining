const MENU_FILES_PATH = '/api/menus/v1';

export const menuCalendarFilePath = () => `${MENU_FILES_PATH}/calendar.json`;

export const menuDayFilePath = (date: string) => `${MENU_FILES_PATH}/days/${date}.json`;

export const menuFileUrl = (siteUrl: string, path: string) => {
  let end = siteUrl.length;
  while (end > 0 && siteUrl[end - 1] === '/') end -= 1;
  return `${siteUrl.slice(0, end)}${path}`;
};
