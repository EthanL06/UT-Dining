import { create } from 'zustand';

interface TabAccessoryState {
  accessoryTop: number | null;
  setAccessoryTop: (top: number) => void;
}

export const useTabAccessoryStore = create<TabAccessoryState>((set) => ({
  accessoryTop: null,
  setAccessoryTop: (top) =>
    set((state) => (state.accessoryTop === top ? state : { accessoryTop: top })),
}));
