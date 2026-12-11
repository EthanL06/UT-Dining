import { useEffect } from 'react';
import { AppState } from 'react-native';
import { updateHomeWidgets } from '~/services/widgets/widgets';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { log } from '~/utils/log';
import { useDatabase } from './useDatabase';
import { useFavoritesList } from './useFavorites';

const WIDGET_SETTLE_MS = 250;
const FOREGROUND_COOLDOWN_MS = 60_000;

export const useHomeWidgets = () => {
  const db = useDatabase();
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const { loadedAt: favoritesChangedAt } = useFavoritesList();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a sync or a favorite change replaces what the widgets show
  useEffect(() => {
    if (favoritesChangedAt === undefined) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastAppStateRunAt = 0;

    const schedule = (delayMs: number) => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        lastAppStateRunAt = Date.now();
        updateHomeWidgets(db, useColloquialNames).catch((error: unknown) =>
          log.warn('Updating home screen widgets failed', { error }),
        );
      }, delayMs);
    };

    schedule(WIDGET_SETTLE_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && next !== 'background') return;
      if (Date.now() - lastAppStateRunAt < FOREGROUND_COOLDOWN_MS) return;
      schedule(WIDGET_SETTLE_MS);
    });
    return () => {
      if (timer !== null) clearTimeout(timer);
      subscription.remove();
    };
  }, [db, useColloquialNames, lastSyncedAt, favoritesChangedAt]);
};
