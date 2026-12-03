import { create } from 'zustand';
import { isDevVariant } from '~/utils/appVariant';
import { parseQaBreakParts, type QaBreakPart } from '~/utils/qaBreak';
import { miscStorage } from './misc-storage';

const KEY = 'qa-broken-parts';

interface QaBreakState {
  broken: QaBreakPart[];
  revision: number;
  setBroken: (broken: QaBreakPart[]) => void;
  toggle: (part: QaBreakPart, on: boolean) => void;
}

export const useQaBreakStore = create<QaBreakState>((set, get) => ({
  broken: isDevVariant ? parseQaBreakParts(miscStorage.getString(KEY)) : [],
  revision: 0,
  setBroken: (broken) => {
    if (!isDevVariant) return;
    if (broken.length === 0) miscStorage.remove(KEY);
    else miscStorage.set(KEY, broken.join(','));
    set((state) => ({ broken, revision: state.revision + 1 }));
  },
  toggle: (part, on) => {
    const rest = get().broken.filter((item) => item !== part);
    get().setBroken(on ? [...rest, part] : rest);
  },
}));
