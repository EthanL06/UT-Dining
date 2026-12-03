import { useEffect } from 'react';
import { AppState } from 'react-native';
import { updateHomeWidgets } from '~/services/widgets/widgets';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { log } from '~/utils/log';
import { useDatabase } from './useDatabase';
import { useFavoritesList } from './useFavorites';

export const useHomeWidgets = () => {
  const db = useDatabase();
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const { loadedAt: favoritesChangedAt } = useFavoritesList();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a sync or a favorite change replaces what the widgets show
  useEffect(() => {
    const run = () => {
      updateHomeWidgets(db, useColloquialNames).catch((error: unknown) =>
        log.warn('Updating home screen widgets failed', { error }),
      );
    };

    run();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' || next === 'background') run();
    });
    return () => subscription.remove();
  }, [db, useColloquialNames, lastSyncedAt, favoritesChangedAt]);
};
