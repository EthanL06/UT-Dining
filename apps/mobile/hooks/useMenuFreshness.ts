import { useQueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { useQaMenuFreshnessStore } from '~/store/useQaMenuFreshnessStore';
import { haptics } from '~/utils/haptics';
import { toSyncStatus } from '~/utils/homeView';
import { log } from '~/utils/log';
import { applyFreshnessOverride, type FreshnessInput, menuFreshness } from '~/utils/menuFreshness';
import type { RefreshResult } from '~/utils/pullRefresh';
import { forceMenuSync, useMenuSync } from './useMenuSync';
import { useNow } from './useNow';

const RETRY_TIMEOUT_MS = 30_000;
const QA_RETRY_DELAY_MS = 600;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useFreshnessInput = (): FreshnessInput => {
  const menuSync = useMenuSync();
  const lastSyncedAt = useDataSyncStore((state) => state.lastSupabaseQueryTime);
  const override = useQaMenuFreshnessStore((state) => state.override);
  const now = useNow();
  return applyFreshnessOverride(override, {
    sync: toSyncStatus(menuSync),
    lastSyncedAt,
    now: now.getTime(),
  });
};

export const useMenuFreshness = () => {
  const input = useFreshnessInput();
  return { freshness: menuFreshness(input), now: input.now };
};

export const useRetryMenuSync = () => {
  const queryClient = useQueryClient();

  return async (): Promise<RefreshResult> => {
    const { override, setOverride } = useQaMenuFreshnessStore.getState();
    if (override === 'offline' || override === 'failed') {
      await wait(QA_RETRY_DELAY_MS);
      haptics.error();
      return override;
    }

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const networkState = await Network.getNetworkStateAsync();
      if (!networkState.isConnected) {
        haptics.error();
        return 'offline';
      }
      const timeout = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Request timeout')), RETRY_TIMEOUT_MS);
      });
      await Promise.race([forceMenuSync(queryClient), timeout]);
      if (override === 'yesterday') setOverride('live');
      return 'updated';
    } catch (error) {
      log.warn('Error refreshing data', { error });
      haptics.error();
      return 'failed';
    } finally {
      clearTimeout(timeoutId);
    }
  };
};
