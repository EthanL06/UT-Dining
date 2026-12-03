import { router, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';
import {
  onQuickAction,
  takePendingQuickAction,
  updateQuickActions,
} from '~/services/quickActions/quickActions';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { log } from '~/utils/log';
import { type QuickActionTarget, quickActionTarget } from '~/utils/quickActions';
import { useDatabase } from './useDatabase';
import { useFavoritesList } from './useFavorites';

const openTarget = (target: QuickActionTarget) => {
  switch (target.kind) {
    case 'map':
      router.navigate('/map');
      return;
    case 'favorites':
      router.navigate('/favorites');
      return;
    case 'hall':
      router.navigate({ pathname: '/location/[location]', params: { location: target.location } });
      return;
  }
};

const open = (action: Parameters<typeof quickActionTarget>[0] | null) => {
  const target = action ? quickActionTarget(action) : null;
  if (target) openTarget(target);
};

export const useQuickActions = () => {
  const db = useDatabase();
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const { loadedAt: favoritesChangedAt } = useFavoritesList();
  const navigationReady = Boolean(useRootNavigationState()?.key);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a sync or a favorite change replaces the hall actions
  useEffect(() => {
    updateQuickActions(db, useColloquialNames).catch((error: unknown) =>
      log.warn('Updating Home Screen quick actions failed', { error }),
    );
  }, [db, useColloquialNames, lastSyncedAt, favoritesChangedAt]);

  useEffect(() => {
    if (!navigationReady) return;
    const subscription = onQuickAction(open);
    takePendingQuickAction()
      .then(open)
      .catch((error: unknown) => log.warn('Reading the launch quick action failed', { error }));
    return () => subscription.remove();
  }, [navigationReady]);
};
