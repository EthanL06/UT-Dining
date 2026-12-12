import type { MenuDayVersions, SyncTableVersions } from '@ut-dining/core';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { zustandStorage } from './rnmmkv-storage';

interface DataSyncState {
  lastSupabaseQueryTime: number | null;
  menuDayVersions: MenuDayVersions;
  tableVersions: SyncTableVersions;
  setLastSupabaseQueryTime: (timestamp: number) => void;
  setMenuDayVersions: (versions: MenuDayVersions) => void;
  setTableVersions: (versions: SyncTableVersions) => void;
  resetSyncedVersions: () => void;
}

export const useDataSyncStore = create<DataSyncState>()(
  persist(
    (set) => ({
      lastSupabaseQueryTime: null,
      menuDayVersions: {},
      tableVersions: {},

      setLastSupabaseQueryTime: (timestamp: number) => {
        set({ lastSupabaseQueryTime: timestamp });
      },

      setMenuDayVersions: (versions: MenuDayVersions) => {
        set({ menuDayVersions: versions });
      },

      setTableVersions: (versions: SyncTableVersions) => {
        set({ tableVersions: versions });
      },

      resetSyncedVersions: () => {
        set({ menuDayVersions: {}, tableVersions: {}, lastSupabaseQueryTime: null });
      },
    }),
    {
      name: 'data-sync-storage',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
