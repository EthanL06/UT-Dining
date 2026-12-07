import type { PlaceHoursInput } from '@ut-dining/core';
import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import type { Location } from '~/services/database/schema';
import {
  closingActivitySupported,
  endClosingActivities,
  hasClosingActivity,
  startClosingActivity,
} from '~/services/liveActivity/closingActivity';
import { useClosingActivityStore } from '~/store/useClosingActivityStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { isDevVariant } from '~/utils/appVariant';
import {
  type ClosingButton,
  closingButton,
  isTrackingPlace,
  planClosingActivity,
} from '~/utils/closingActivity';
import { haptics } from '~/utils/haptics';
import { useLocationName } from '~/utils/locations';
import { log } from '~/utils/log';

export const placeLink = (location: string) =>
  `${isDevVariant ? 'ut-dining-dev' : 'ut-dining'}://location/${encodeURIComponent(location)}`;

export const useClosingActivity = (
  location: string,
  locationData: Location | null,
  now: Date,
): { button: ClosingButton; toggle: () => void } => {
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const name = useLocationName(location, useColloquialNames);
  const tracked = useClosingActivityStore((state) => state.tracked);
  const setTracked = useClosingActivityStore((state) => state.setTracked);
  const showNotice = useClosingActivityStore((state) => state.showNotice);
  const tracking = isTrackingPlace(tracked, location, now);
  const hours: PlaceHoursInput | null = locationData
    ? {
        regular_service_hours:
          locationData.regular_service_hours as PlaceHoursInput['regular_service_hours'],
        force_close: locationData.force_close,
      }
    : null;
  const label = name || location;
  const plan = hours ? planClosingActivity(hours, label, now) : ({ kind: 'closed' } as const);
  const liveActivitiesOn = useFeatureEnabled('live_activities');
  const button = closingButton(closingActivitySupported && liveActivitiesOn, plan.kind, tracking);

  const toggle = () => {
    if (tracking) {
      setTracked(null);
      haptics.remove();
      showNotice('stopped', location);
      void endClosingActivities();
      return;
    }
    const fresh = hours ? planClosingActivity(hours, label, new Date()) : null;
    if (fresh?.kind !== 'trackable') return;
    startClosingActivity(fresh.props, placeLink(location), fresh.closesAt)
      .then((result) => {
        switch (result) {
          case 'started':
            setTracked({ location, closesAt: fresh.props.closesAt });
            haptics.success();
            showNotice('started', location);
            return;
          case 'blocked':
            Alert.alert(
              'Live Activities are off',
              'Turn on Live Activities for UT Dining in Settings to see the countdown on your Lock Screen.',
            );
            return;
          case 'unsupported':
            return;
        }
      })
      .catch((error: unknown) => log.warn('Starting the closing countdown failed', { error }));
  };

  return { button, toggle };
};

export const useClosingActivityCleanup = () => {
  const setTracked = useClosingActivityStore((state) => state.setTracked);
  const liveActivitiesOn = useFeatureEnabled('live_activities');

  useEffect(() => {
    if (!closingActivitySupported) return;
    const run = async () => {
      const { tracked } = useClosingActivityStore.getState();
      if (!liveActivitiesOn) {
        if (tracked || (await hasClosingActivity())) await endClosingActivities();
        if (tracked) setTracked(null);
        return;
      }
      if (!tracked) return;
      if (tracked.closesAt <= Date.now()) {
        await endClosingActivities();
        setTracked(null);
        return;
      }
      if (!(await hasClosingActivity())) setTracked(null);
    };
    const runSafely = () => {
      run().catch((error: unknown) => log.warn('Checking the closing countdown failed', { error }));
    };

    runSafely();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') runSafely();
    });
    return () => subscription.remove();
  }, [setTracked, liveActivitiesOn]);
};
