import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { HomeSort } from '~/utils/homeList';

import { zustandStorage } from './rnmmkv-storage';

interface SettingsState {
  useColloquialNames: boolean;
  toggleColloquialNames: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (isDarkMode: boolean) => void;
  isColorBlindMode: boolean;
  toggleColorBlindMode: () => void;
  isNearbyAlertsEnabled: boolean;
  setNearbyAlertsEnabled: (isEnabled: boolean) => void;
  isFavoriteAlertsEnabled: boolean;
  setFavoriteAlertsEnabled: (isEnabled: boolean) => void;
  isMealRemindersEnabled: boolean;
  setMealRemindersEnabled: (isEnabled: boolean) => void;
  isEventAlertsEnabled: boolean;
  setEventAlertsEnabled: (isEnabled: boolean) => void;
  homeSort: HomeSort;
  setHomeSort: (sort: HomeSort) => void;
}

const devicePrefersDarkMode = Appearance.getColorScheme() === 'dark';

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      useColloquialNames: false,
      toggleColloquialNames: () => {
        set((state) => ({
          useColloquialNames: !state.useColloquialNames,
        }));
      },
      isDarkMode: devicePrefersDarkMode,
      toggleDarkMode: () => {
        set((state) => ({
          isDarkMode: !state.isDarkMode,
        }));
      },
      setDarkMode: (isDarkMode) => {
        set({ isDarkMode });
      },
      isColorBlindMode: false,
      toggleColorBlindMode: () => {
        set((state) => ({
          isColorBlindMode: !state.isColorBlindMode,
        }));
      },
      isNearbyAlertsEnabled: false,
      setNearbyAlertsEnabled: (isNearbyAlertsEnabled) => {
        set({ isNearbyAlertsEnabled });
      },
      isFavoriteAlertsEnabled: false,
      setFavoriteAlertsEnabled: (isFavoriteAlertsEnabled) => {
        set({ isFavoriteAlertsEnabled });
      },
      isMealRemindersEnabled: true,
      setMealRemindersEnabled: (isMealRemindersEnabled) => {
        set({ isMealRemindersEnabled });
      },
      isEventAlertsEnabled: false,
      setEventAlertsEnabled: (isEventAlertsEnabled) => {
        set({ isEventAlertsEnabled });
      },
      homeSort: 'default',
      setHomeSort: (homeSort) => {
        set({ homeSort });
      },
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
