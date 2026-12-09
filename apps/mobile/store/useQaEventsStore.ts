import { create } from 'zustand';
import { isDevVariant } from '~/utils/appVariant';
import { miscStorage } from './misc-storage';

const KEY = 'qa-sample-events';

interface QaEventsState {
  sample: boolean;
  setSample: (on: boolean) => void;
}

export const useQaEventsStore = create<QaEventsState>((set) => ({
  sample: isDevVariant && miscStorage.getBoolean(KEY) === true,
  setSample: (on) => {
    if (!isDevVariant) return;
    if (on) miscStorage.set(KEY, true);
    else miscStorage.remove(KEY);
    set({ sample: on });
  },
}));
