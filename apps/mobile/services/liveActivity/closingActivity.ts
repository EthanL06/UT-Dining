import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { ClosingActivityProps } from '~/utils/closingActivity';
import { log } from '~/utils/log';

type ClosingFactory = typeof import('~/widgets/ClosingActivity').ClosingLiveActivity;

export const closingActivitySupported =
  Platform.OS === 'ios' &&
  Boolean(
    requireOptionalNativeModule<{ LiveActivityFactory?: unknown }>('ExpoWidgets')
      ?.LiveActivityFactory,
  );

let factory: Promise<ClosingFactory | null> | undefined;

const loadFactory = () => {
  factory ??= closingActivitySupported
    ? import('~/widgets/ClosingActivity').then((module) => module.ClosingLiveActivity)
    : Promise.resolve(null);
  return factory;
};

export type StartResult = 'started' | 'unsupported' | 'blocked';

export const endClosingActivities = async () => {
  const loaded = await loadFactory();
  if (!loaded) return;
  await Promise.all(
    loaded
      .getInstances()
      .map((activity) =>
        activity
          .end('immediate')
          .catch((error: unknown) => log.warn('Ending a Live Activity failed', { error })),
      ),
  );
};

export const startClosingActivity = async (
  props: ClosingActivityProps,
  url: string,
  closesAt: Date,
): Promise<StartResult> => {
  const loaded = await loadFactory();
  if (!loaded) return 'unsupported';
  await endClosingActivities();
  try {
    loaded.start(props, url, closesAt);
    return 'started';
  } catch (error) {
    log.warn('Starting a Live Activity failed', { error });
    return 'blocked';
  }
};

export const hasClosingActivity = async (): Promise<boolean> => {
  const loaded = await loadFactory();
  return loaded ? loaded.getInstances().length > 0 : false;
};
