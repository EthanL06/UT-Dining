import { create } from 'zustand';
import { isDevVariant } from '~/utils/appVariant';
import { miscStorage } from './misc-storage';

const KEY = 'qa-year-in-food';

interface QaYearInFoodState {
  preview: boolean;
  setPreview: (on: boolean) => void;
}

export const useQaYearInFoodStore = create<QaYearInFoodState>((set) => ({
  preview: isDevVariant && miscStorage.getBoolean(KEY) === true,
  setPreview: (on) => {
    if (!isDevVariant) return;
    if (on) miscStorage.set(KEY, true);
    else miscStorage.remove(KEY);
    set({ preview: on });
  },
}));
