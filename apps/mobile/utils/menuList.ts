export type MenuStatus = 'loading' | 'offline' | 'error' | 'none' | 'no-menu' | 'ready';

export type MenuEmptyState =
  | { kind: 'skeleton' }
  | { kind: 'syncing' }
  | { kind: 'message'; title: string; subtitle: string };

const NO_MENU: MenuEmptyState = {
  kind: 'message',
  title: 'No menu for this day',
  subtitle: "UT hasn't posted a menu here for this day.",
};

export const menuEmptyState = ({
  menu,
  syncing,
  searching,
  filtering,
  hidingAllergies = false,
}: {
  menu: MenuStatus;
  syncing: boolean;
  searching: boolean;
  filtering: boolean;
  hidingAllergies?: boolean;
}): MenuEmptyState => {
  if (menu === 'loading') return { kind: 'skeleton' };
  if (menu === 'no-menu') return NO_MENU;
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
  if (menu === 'none') return NO_MENU;
  const subtitle = searching
    ? 'Try a different search term.'
    : filtering
      ? 'Try adjusting your filters.'
      : hidingAllergies
        ? 'Every dish here is on your allergy list.'
        : 'Please try again later.';
  return { kind: 'message', title: 'No items found.', subtitle };
};

export const FIRST_PAINT_ROWS = 12;

export const rowsToShow = <T>(
  rows: T[],
  drawn: { key: string; rows: readonly T[] },
  currentKey: string,
): T[] =>
  drawn.key === currentKey || rows.length <= FIRST_PAINT_ROWS
    ? rows
    : [...rows.slice(0, FIRST_PAINT_ROWS), ...drawn.rows.slice(FIRST_PAINT_ROWS, rows.length)];

export const menuRowKey = (item: { type: string; id: string }, index: number) =>
  item.type === 'skeleton_header' || item.type === 'skeleton_item' ? item.id : `row-${index}`;

export type MenuDayDownloadState = 'ready' | 'downloading' | 'failed' | 'no-menu';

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
    case 'no-menu':
      return 'no-menu';
    case 'ready':
      break;
  }
  if (failed) return 'error';
  if (namesDate !== targetDate) return 'loading';
  if (!defaultMenu) return 'none';
  if (menuFor?.date !== targetDate || menuFor.menu !== defaultMenu) return 'loading';
  return 'ready';
};
