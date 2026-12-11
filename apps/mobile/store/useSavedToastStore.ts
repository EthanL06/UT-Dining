import { create } from 'zustand';
import type { SavedToast } from '~/utils/savedToast';

type ShownSavedToast = SavedToast & { id: number };

interface SavedToastState {
  toast: ShownSavedToast | null;
  show: (toast: SavedToast) => void;
  hide: (id: number) => void;
}

let nextId = 0;

export const useSavedToastStore = create<SavedToastState>((set) => ({
  toast: null,
  show: (toast) => {
    nextId += 1;
    set({ toast: { ...toast, id: nextId } });
  },
  hide: (id) => set((state) => (state.toast?.id === id ? { toast: null } : state)),
}));
