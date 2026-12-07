import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { useNearbyAlerts } from '~/hooks/useNearbyAlerts';
import { analytics } from '~/services/analytics/posthog';
import { useAllergyProfileStore } from '~/store/useAllergyProfileStore';
import { useOnboardingPreviewStore } from '~/store/useOnboardingPreviewStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { log } from '~/utils/log';
import {
  clampStep,
  nextOnboardingStep,
  ONBOARDING_FLOW,
  onboardingFrame,
} from '~/utils/onboardingSteps';
import { OnboardingBackdrop } from './OnboardingBackdrop';
import { OnboardingBanner } from './OnboardingBanner';
import { OnboardingSheet } from './OnboardingSheet';

type Phase = 'showing' | 'asking' | 'closing';

type Choice = 'turned_on' | 'not_now' | 'unseen';

const SHEET_INSET = 8;
const CLOSE = { duration: 380, easing: Easing.bezier(0.33, 1, 0.68, 1) };

const OnboardingFlow = () => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const isNearbyEnabled = useSettingsStore((state) => state.isNearbyAlertsEnabled);
  const setFavoriteAlertsEnabled = useSettingsStore((state) => state.setFavoriteAlertsEnabled);
  const setHomeSort = useSettingsStore((state) => state.setHomeSort);
  const savedStep = useOnboardingStore((state) => state.currentStep);
  const setCurrentStep = useOnboardingStore((state) => state.setCurrentStep);
  const completeOnboarding = useOnboardingStore((state) => state.completeOnboarding);
  const { turnOn } = useNearbyAlerts();
  const favoriteAlertsAvailable = useFeatureEnabled('favorite_alerts');
  const resetAllergyProfile = useAllergyProfileStore((state) => state.resetProfile);
  const previewStep = useOnboardingPreviewStore((state) => state.step);
  const setPreviewStep = useOnboardingPreviewStore((state) => state.setStep);
  const stepIndex = clampStep(previewStep ?? savedStep);
  const step = ONBOARDING_FLOW[stepIndex] ?? ONBOARDING_FLOW[0];
  const [phase, setPhase] = useState<Phase>('showing');
  const [choices, setChoices] = useState<{
    notifications: Choice;
    location: Choice;
    nearby: Choice;
    favoriteAlerts: Choice;
  }>({
    notifications: 'unseen',
    location: 'unseen',
    nearby: 'unseen',
    favoriteAlerts: 'unseen',
  });
  const [sheetHeight, setSheetHeight] = useState(205);
  const [locationGranted, setLocationGranted] = useState(false);
  const hasTrackedStart = useRef(false);

  const closing = useSharedValue(0);

  useEffect(() => {
    if (hasTrackedStart.current) return;
    hasTrackedStart.current = true;
    analytics.capture('onboarding_start', { onboarding_version: '2.0' });
  }, []);

  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(({ granted }) => setLocationGranted(granted))
      .catch((error: unknown) => log.warn('Could not check location in onboarding', { error }));
  }, []);

  const frame = useMemo(
    () => (step ? onboardingFrame(step, { width, height }, sheetHeight + SHEET_INSET) : null),
    [step, width, height, sheetHeight],
  );

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - closing.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: closing.value * (sheetHeight + SHEET_INSET * 2 + 40) }],
  }));

  if (!step || !frame) return null;

  const goNext = () => {
    setPhase('showing');
    const next = nextOnboardingStep(stepIndex, { locationGranted, favoriteAlertsAvailable });
    if (previewStep === null) setCurrentStep(next);
    else setPreviewStep(next);
  };

  const finish = () => {
    if (previewStep !== null) {
      setPreviewStep(null);
      return;
    }
    analytics.capture('onboarding_completed', {
      onboarding_version: '2.0',
      notifications_choice: choices.notifications,
      location_choice: choices.location,
      nearby_choice: choices.nearby,
      nearby_menus_enabled: isNearbyEnabled,
      favorite_alerts_choice: choices.favoriteAlerts,
    });
    completeOnboarding();
  };

  const askNotifications = async () => {
    setPhase('asking');
    try {
      await Notifications.requestPermissionsAsync();
    } catch (error) {
      log.error('Could not ask for notifications in onboarding', error);
    }
    setChoices((current) => ({ ...current, notifications: 'turned_on' }));
    goNext();
  };

  const askLocation = async () => {
    setPhase('asking');
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      setLocationGranted(granted);
      if (granted) setHomeSort('nearest');
    } catch (error) {
      log.error('Could not ask for location in onboarding', error);
    }
    setChoices((current) => ({ ...current, location: 'turned_on' }));
    goNext();
  };

  const askNearby = async () => {
    setPhase('asking');
    await turnOn();
    setChoices((current) => ({ ...current, nearby: 'turned_on' }));
    goNext();
  };

  const turnOnFavoriteAlerts = async () => {
    setPhase('asking');
    setFavoriteAlertsEnabled(true);
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status === 'undetermined') await Notifications.requestPermissionsAsync();
    } catch (error) {
      log.error('Could not ask for notifications for Favorite Alerts', error);
    }
    setChoices((current) => ({ ...current, favoriteAlerts: 'turned_on' }));
    goNext();
  };

  const onPrimary = () => {
    if (phase !== 'showing') return;
    switch (step.action) {
      case 'continue':
      case 'allergies':
        goNext();
        return;
      case 'notifications':
        void askNotifications();
        return;
      case 'location':
        void askLocation();
        return;
      case 'nearby':
        void askNearby();
        return;
      case 'favoriteAlerts':
        void turnOnFavoriteAlerts();
        return;
      case 'finish':
        setPhase('closing');
        closing.value = withTiming(1, CLOSE, (finished) => {
          if (finished) runOnJS(finish)();
        });
        return;
      default:
        return step.action satisfies never;
    }
  };

  const onDecline = () => {
    if (phase !== 'showing') return;
    if (step.action === 'allergies' && previewStep === null) resetAllergyProfile();
    if (step.action === 'notifications') {
      setChoices((current) => ({ ...current, notifications: 'not_now' }));
    }
    if (step.action === 'location') setChoices((current) => ({ ...current, location: 'not_now' }));
    if (step.action === 'nearby') setChoices((current) => ({ ...current, nearby: 'not_now' }));
    if (step.action === 'favoriteAlerts') {
      setChoices((current) => ({ ...current, favoriteAlerts: 'not_now' }));
    }
    goNext();
  };

  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, overlayStyle]}>
      <OnboardingBackdrop
        screen={step.screen}
        frame={frame}
        width={width}
        isDarkMode={isDarkMode}
      />
      {step.banner && phase !== 'closing' && (
        <OnboardingBanner
          key={step.id}
          banner={step.banner}
          top={insets.top + 6}
          isDarkMode={isDarkMode}
        />
      )}
      <View style={styles.sheetSlot} pointerEvents="box-none">
        <Reanimated.View style={sheetStyle}>
          <OnboardingSheet
            step={step}
            isDarkMode={isDarkMode}
            busy={phase !== 'showing'}
            onPrimary={onPrimary}
            onDecline={onDecline}
            onHeight={(next) =>
              setSheetHeight((current) =>
                Math.abs(current - next) < 1 ? current : Math.round(next),
              )
            }
          />
        </Reanimated.View>
      </View>
    </Reanimated.View>
  );
};

const OnboardingScreen = ({ isOnboardingComplete }: { isOnboardingComplete: boolean }) => {
  const isPreviewing = useOnboardingPreviewStore((state) => state.step !== null);
  return (
    <Modal transparent animationType="fade" visible={!isOnboardingComplete || isPreviewing}>
      <SafeAreaProvider>
        <OnboardingFlow />
      </SafeAreaProvider>
    </Modal>
  );
};

export default OnboardingScreen;

const styles = StyleSheet.create({
  sheetSlot: {
    position: 'absolute',
    left: SHEET_INSET,
    right: SHEET_INSET,
    bottom: SHEET_INSET,
  },
});
