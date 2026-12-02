import type { LoadedMenuDays, MenuCalendarDay } from '@ut-dining/core';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from './rnmmkv-storage';

interface MenuCalendarState {
  calendar: MenuCalendarDay[] | null;
  loaded: LoadedMenuDays;
  setCalendar: (calendar: MenuCalendarDay[]) => void;
  markLoaded: (date: string, version: string) => void;
  keepLoaded: (dates: readonly string[]) => void;
}

export const useMenuCalendarStore = create<MenuCalendarState>()(
  persist(
    (set) => ({
      calendar: null,
      loaded: {},
      setCalendar: (calendar) => set({ calendar }),
      markLoaded: (date, version) =>
        set((state) => ({ loaded: { ...state.loaded, [date]: { version, at: Date.now() } } })),
      keepLoaded: (dates) =>
        set((state) => ({
          loaded: Object.fromEntries(
            Object.entries(state.loaded).filter(([date]) => dates.includes(date)),
          ),
        })),
    }),
    {
      name: 'menu-calendar-storage',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
