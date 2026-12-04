export const TAB_BAR_HEIGHT = 62;
export const STATUS_TOAST_GAP = 12;

export type TabBarAccessory =
  | { kind: 'none' }
  | { kind: 'measuring' }
  | { kind: 'shown'; top: number };

export const statusToastBottom = ({
  windowHeight,
  safeAreaBottom,
  accessory,
}: {
  windowHeight: number;
  safeAreaBottom: number;
  accessory: TabBarAccessory;
}): number => {
  const aboveTabBar = safeAreaBottom + TAB_BAR_HEIGHT + STATUS_TOAST_GAP;
  switch (accessory.kind) {
    case 'none':
    case 'measuring':
      return aboveTabBar;
    case 'shown': {
      const aboveAccessory = windowHeight - accessory.top + STATUS_TOAST_GAP;
      if (aboveAccessory < STATUS_TOAST_GAP || aboveAccessory > windowHeight / 2)
        return aboveTabBar;
      return aboveAccessory;
    }
  }
};
