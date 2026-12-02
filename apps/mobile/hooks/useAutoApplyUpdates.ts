import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';
import { applyLatestUpdate } from '~/services/qa/updates';
import { isDevVariant } from '~/utils/appVariant';
import { log } from '~/utils/log';

const shouldAutoApply = () => isDevVariant && Updates.isEnabled && !__DEV__;

const apply = () => {
  applyLatestUpdate().catch((error: unknown) =>
    log.warn('Could not apply the latest dev app update', { error }),
  );
};

const openedFromPreviewLink = async () => {
  const url = await Linking.getInitialURL().catch(() => null);
  return url?.includes('preview/') ?? false;
};

const applyAtLaunch = async () => {
  if (await openedFromPreviewLink()) return;
  apply();
};

export const useAutoApplyUpdates = () => {
  useEffect(() => {
    if (!shouldAutoApply()) return;
    void applyAtLaunch();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') apply();
    });
    return () => subscription.remove();
  }, []);
};
