export type MenuStatus = 'loading' | 'offline' | 'error' | 'none' | 'ready';

export type MenuEmptyState =
  | { kind: 'skeleton' }
  | { kind: 'syncing' }
  | { kind: 'message'; title: string; subtitle: string };

export const menuEmptyState = ({
  menu,
  syncing,
  searching,
  filtering,
}: {
  menu: MenuStatus;
  syncing: boolean;
  searching: boolean;
  filtering: boolean;
}): MenuEmptyState => {
  if (menu === 'loading') return { kind: 'skeleton' };
  if (menu === 'offline') {
    return {
      kind: 'message',
      title: "This day's menu didn't load",
      subtitle: "Check your connection. We'll try again when you're back online.",
    };
  }
  if (syncing) return { kind: 'syncing' };
  if (menu === 'error') {
    return {
      kind: 'message',
      title: 'Error Loading Menu',
      subtitle: 'There was an error loading the menu. Please try again.',
    };
  }
  if (menu === 'none') {
    return {
      kind: 'message',
      title: 'No menu for this day',
      subtitle: "UT hasn't posted a menu here for this day.",
    };
  }
  const subtitle = searching
    ? 'Try a different search term.'
    : filtering
      ? 'Try adjusting your filters.'
      : 'Please try again later.';
  return { kind: 'message', title: 'No items found.', subtitle };
};

export const FIRST_PAINT_ROWS = 12;

export const rowsToShow = <T>(rows: T[], shownKey: string, currentKey: string): T[] =>
  shownKey === currentKey ? rows : rows.slice(0, FIRST_PAINT_ROWS);

export type MenuDayDownloadState = 'ready' | 'downloading' | 'failed';

export const menuDayStatus = ({
  forced,
  download,
  targetDate,
  namesDate,
  defaultMenu,
  menuFor,
  failed,
}: {
  forced: boolean;
  download: MenuDayDownloadState;
  targetDate: string;
  namesDate: string | null;
  defaultMenu: string | null;
  menuFor: { date: string; menu: string } | null;
  failed: boolean;
}): MenuStatus => {
  if (forced) return 'loading';
  switch (download) {
    case 'failed':
      return 'offline';
    case 'downloading':
      return 'loading';
    case 'ready':
      break;
  }
  if (failed) return 'error';
  if (namesDate !== targetDate) return 'loading';
  if (!defaultMenu) return 'none';
  if (menuFor?.date !== targetDate || menuFor.menu !== defaultMenu) return 'loading';
  return 'ready';
};
