import { create } from 'zustand';
import { isDevVariant } from '~/utils/appVariant';
import { isFreshnessOverride, type MenuFreshnessOverride } from '~/utils/menuFreshness';
import { miscStorage } from './misc-storage';

const KEY = 'qa-menu-freshness';

const readOverride = (): MenuFreshnessOverride => {
  if (!isDevVariant) return 'live';
  const value = miscStorage.getString(KEY);
  return isFreshnessOverride(value) ? value : 'live';
};

interface QaMenuFreshnessState {
  override: MenuFreshnessOverride;
  setOverride: (override: MenuFreshnessOverride) => void;
}

export const useQaMenuFreshnessStore = create<QaMenuFreshnessState>((set) => ({
  override: readOverride(),
  setOverride: (override) => {
    if (!isDevVariant) return;
    if (override === 'live') miscStorage.remove(KEY);
    else miscStorage.set(KEY, override);
    set({ override });
  },
}));
