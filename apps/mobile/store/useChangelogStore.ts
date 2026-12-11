import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { fetchChangelog } from '~/services/changelog/changelog';
import type { ChangelogEntry } from '~/services/changelog/types';
import { log } from '~/utils/log';
import { zustandStorage } from './rnmmkv-storage';

interface ChangelogState {
  entries: ChangelogEntry[];
  setEntries: (entries: ChangelogEntry[]) => void;
  lastSeenVersion: string | null;
  ignoredUpdateVersion: string | null;
  markVersionSeen: (version: string) => void;
  ignoreUpdate: (version: string) => void;
  resetChangelog: () => void;
}

export const useChangelogStore = create<ChangelogState>()(
  persist(
    (set) => ({
      entries: [],
      setEntries: (entries) => set({ entries }),
      lastSeenVersion: null,
      ignoredUpdateVersion: null,
      markVersionSeen: (version) => set({ lastSeenVersion: version }),
      ignoreUpdate: (version) => set({ ignoredUpdateVersion: version }),
      resetChangelog: () => set({ lastSeenVersion: null, ignoredUpdateVersion: null }),
    }),
    {
      name: 'changelog-storage',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);

export type ChangelogPrompt =
  | {
      kind: 'update';
      version: string;
      required: boolean;
      releaseNotes: string | null;
      message?: string | null;
      preview?: boolean;
    }
  | { kind: 'whats-new'; version: string; preview?: boolean };

interface ChangelogPromptState {
  prompt: ChangelogPrompt | null;
  showPrompt: (prompt: ChangelogPrompt) => void;
  hidePrompt: () => void;
}

export const useChangelogPromptStore = create<ChangelogPromptState>()((set) => ({
  prompt: null,
  showPrompt: (prompt) => set({ prompt }),
  hidePrompt: () => set({ prompt: null }),
}));

const CHANGELOG_REFRESH_COOLDOWN_MS = 30 * 60_000;

let refreshInFlight: Promise<boolean> | null = null;
let lastFetchedAt = 0;

export const refreshChangelog = (force = false) => {
  const store = useChangelogStore.getState();
  if (
    !force &&
    lastFetchedAt > 0 &&
    store.entries.length > 0 &&
    Date.now() - lastFetchedAt < CHANGELOG_REFRESH_COOLDOWN_MS
  ) {
    return Promise.resolve(true);
  }
  if (!refreshInFlight) {
    refreshInFlight = fetchChangelog()
      .then((entries) => {
        lastFetchedAt = Date.now();
        const prev = useChangelogStore.getState().entries;
        if (JSON.stringify(prev) !== JSON.stringify(entries)) {
          useChangelogStore.getState().setEntries(entries);
        }
        return true;
      })
      .catch((error) => {
        log.warn('Changelog fetch failed', { error });
        return false;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
};
