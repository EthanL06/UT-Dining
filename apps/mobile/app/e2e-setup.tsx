import { useQueryClient } from '@tanstack/react-query';
import { parseAllergyProfile } from '@ut-dining/core';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { SheetManager } from 'react-native-actions-sheet';
import { SERVICE_STATUS_QUERY_KEY } from '~/hooks/useServiceStatus';

import { setLocalAdminSession } from '~/services/admin/session';
import { currentAppVersion } from '~/services/rating/rating';
import { useAllergyProfileStore } from '~/store/useAllergyProfileStore';
import { useAppLaunchStore } from '~/store/useAppLaunchStore';
import { useFiltersStore } from '~/store/useFiltersStore';
import { todayKey, useMealPlanStore } from '~/store/useMealPlanStore';
import { useNotificationsStore } from '~/store/useNotificationsStore';
import { useOnboardingPreviewStore } from '~/store/useOnboardingPreviewStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { useQaBreakStore } from '~/store/useQaBreakStore';
import { useQaEventsStore } from '~/store/useQaEventsStore';
import { useQaMenuFreshnessStore } from '~/store/useQaMenuFreshnessStore';
import { useQaYearInFoodStore } from '~/store/useQaYearInFoodStore';
import { useSavedToastStore } from '~/store/useSavedToastStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { isDevVariant } from '~/utils/appVariant';
import { describeBackend } from '~/utils/backend';
import { getTodayInCentralTime } from '~/utils/date';
import { log } from '~/utils/log';
import { isFreshnessOverride } from '~/utils/menuFreshness';
import { isSortBy } from '~/utils/menuSort';
import { clampStep } from '~/utils/onboardingSteps';
import { parseQaBreakParts } from '~/utils/qaBreak';
import { realNow, setQaClock } from '~/utils/qaClock';
import { parseQaClock } from '~/utils/qaClockTarget';
import { sampleMealPlanItems } from '~/utils/sampleMealPlan';
import { parseSavedToastPreview } from '~/utils/savedToast';
import { parseServiceStatus } from '~/utils/serviceStatus';

export default function E2ESetup() {
  const skipOnboarding = useOnboardingStore((state) => state.skipOnboarding);
  const setOnboardingPreview = useOnboardingPreviewStore((state) => state.setStep);
  const setDarkMode = useSettingsStore((state) => state.setDarkMode);
  const markRatingPromptShown = useAppLaunchStore((state) => state.markRatingPromptShown);
  const setVisibleSince = useNotificationsStore((state) => state.setVisibleSince);
  const setSortBy = useFiltersStore((state) => state.setSortBy);
  const setAllergyProfile = useAllergyProfileStore((state) => state.setProfile);
  const setFreshnessOverride = useQaMenuFreshnessStore((state) => state.setOverride);
  const setBrokenParts = useQaBreakStore((state) => state.setBroken);
  const setYearPreview = useQaYearInFoodStore((state) => state.setPreview);
  const setSampleEvents = useQaEventsStore((state) => state.setSample);
  const queryClient = useQueryClient();
  const {
    sort,
    sheet,
    allergies,
    theme,
    serviceStatus,
    freshness,
    broken,
    open,
    clock,
    days,
    rating,
    onboarding,
    adminAccessToken,
    adminRefreshToken,
    yearInFood,
    events,
    mealPlan,
    saved,
  } = useLocalSearchParams<{
    theme?: string;
    serviceStatus?: string;
    freshness?: string;
    broken?: string;
    open?: string;
    clock?: string;
    days?: string;
    rating?: string;
    onboarding?: string;
    adminAccessToken?: string;
    adminRefreshToken?: string;
    sort?: string;
    sheet?: string;
    allergies?: string;
    yearInFood?: string;
    events?: string;
    mealPlan?: string;
    saved?: string;
  }>();

  useEffect(() => {
    if (isDevVariant) {
      SheetManager.hideAll();
      const clockRequest = parseQaClock({ clock, days }, realNow());
      if (clockRequest.kind === 'set') setQaClock(clockRequest.at);
      if (clockRequest.kind === 'off') setQaClock(null);
      skipOnboarding();
      const onboardingStep = onboarding === undefined ? Number.NaN : Number(onboarding);
      setOnboardingPreview(Number.isInteger(onboardingStep) ? clampStep(onboardingStep) : null);
      if (rating !== 'on') markRatingPromptShown(currentAppVersion());
      setVisibleSince(0);
      if (theme === 'dark' || theme === 'light') setDarkMode(theme === 'dark');
      if (isSortBy(sort)) setSortBy(sort);
      const allergyKeys = (allergies ?? '').split(',');
      setAllergyProfile(
        parseAllergyProfile({ avoid: allergyKeys, diets: allergyKeys, hideMatches: false }),
      );
      const status = parseServiceStatus({ status: serviceStatus });
      if (status) queryClient.setQueryData(SERVICE_STATUS_QUERY_KEY, status);
      setFreshnessOverride(isFreshnessOverride(freshness) ? freshness : 'live');
      setBrokenParts(parseQaBreakParts(broken));
      setYearPreview(yearInFood === 'on');
      setSampleEvents(events === 'sample');
      if (mealPlan === 'sample') {
        useMealPlanStore.setState((state) => ({
          plans: { ...state.plans, [todayKey()]: sampleMealPlanItems('J2 Dining') },
        }));
      }
      if (mealPlan === 'empty') {
        useMealPlanStore.setState({ plans: {} });
      }
    }
    const target = isDevVariant && open ? (`/${open}` as Href) : '/';
    const isLocal = describeBackend(process.env.EXPO_PUBLIC_SUPABASE_URL).kind === 'local';
    if (isDevVariant && isLocal && adminAccessToken && adminRefreshToken) {
      setLocalAdminSession(adminAccessToken, adminRefreshToken)
        .then(() => queryClient.invalidateQueries({ queryKey: ['admin'] }))
        .catch((error: unknown) => log.warn(`Local admin session failed: ${String(error)}`))
        .finally(() => router.replace(target));
    } else {
      router.replace(target);
    }
    if (isDevVariant && sheet === 'filters') {
      setTimeout(() => void SheetManager.show('filters'), 600);
    }
    const savedPreview = isDevVariant
      ? parseSavedToastPreview(saved, getTodayInCentralTime())
      : null;
    if (savedPreview) {
      setTimeout(() => useSavedToastStore.getState().show(savedPreview), 1500);
    }
    if (isDevVariant && sheet === 'allergies') {
      setTimeout(() => void SheetManager.show('allergies'), 600);
    }
  }, [
    sort,
    sheet,
    allergies,
    setAllergyProfile,
    setSortBy,
    skipOnboarding,
    setOnboardingPreview,
    onboarding,
    setVisibleSince,
    setDarkMode,
    markRatingPromptShown,
    theme,
    serviceStatus,
    freshness,
    open,
    setFreshnessOverride,
    broken,
    setBrokenParts,
    yearInFood,
    setYearPreview,
    events,
    setSampleEvents,
    mealPlan,
    saved,
    clock,
    days,
    rating,
    adminAccessToken,
    adminRefreshToken,
    queryClient,
  ]);

  return null;
}
