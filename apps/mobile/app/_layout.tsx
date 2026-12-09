import '~/utils/qaClock';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import {
  DarkTheme,
  DefaultTheme,
  type ErrorBoundaryProps,
  Stack,
  ThemeProvider,
} from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { PostHogProvider } from 'posthog-react-native';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, Appearance, AppState } from 'react-native';
import { SheetProvider } from 'react-native-actions-sheet';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import { useSyncQueries } from 'tanstack-query-dev-tools-expo-plugin';
import { log } from '~/utils/log';

import '../components/sheets/Sheets';

import migrations from '../drizzle/migrations';

import '../global.css';
import * as Device from 'expo-device';
import * as Network from 'expo-network';
import { AppErrorScreen, MIGRATION_ERROR_COPY } from '~/components/AppErrorScreen';
import { NearbyAlertsInitializer } from '~/components/nearby/NearbyAlertsInitializer';
import { PersonalNotificationsInitializer } from '~/components/notifications/PersonalNotificationsInitializer';
import { QuickActionsInitializer } from '~/components/quickActions/QuickActionsInitializer';
import { stackContainerProps } from '~/components/TabStack';
import { SectionBoundary } from '~/components/ui/SectionBoundary';
import { VersionCheckProvider } from '~/components/VersionCheckProvider';
import { HomeWidgetsInitializer } from '~/components/widgets/HomeWidgetsInitializer';
import { useAppFonts } from '~/hooks/useAppFonts';
import { useAutoApplyUpdates } from '~/hooks/useAutoApplyUpdates';
import { useCloseShareSheetOnLink } from '~/hooks/useCloseShareSheetOnLink';
import { usePostHogScreens } from '~/hooks/usePostHogScreens';
import { POSTHOG_CONFIG, posthogClient } from '~/services/analytics/posthog';
import { configureConnection, DATABASE_NAME, writerDb } from '~/services/database/connection';
import { PushNotificationsInitializer } from '~/services/notifications/notifications';
import { useAppLaunchStore } from '~/store/useAppLaunchStore';
import { useSettingsStore } from '~/store/useSettingsStore';
import { getTheme } from '~/utils/theme';

const applyColorScheme = (isDarkMode: boolean) => {
  Appearance.setColorScheme(isDarkMode ? 'dark' : 'light');
  setBackgroundColorAsync(getTheme(isDarkMode).background).catch((error) =>
    log.warn('Could not set the root background color', { error }),
  );
};

applyColorScheme(useSettingsStore.getState().isDarkMode);

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'always',
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => {
    handleFocus(state === 'active');
  });
  return () => subscription.remove();
});

onlineManager.setEventListener((setOnline) => {
  Network.getNetworkStateAsync()
    .then((state) => setOnline(state.isConnected !== false))
    .catch((error) => log.warn('Network state read failed', { error }));
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(state.isConnected !== false);
  });
  return () => subscription.remove();
});

const navigationTheme = (isDarkMode: boolean) => {
  const base = isDarkMode ? DarkTheme : DefaultTheme;
  return { ...base, colors: { ...base.colors, background: getTheme(isDarkMode).background } };
};

const AppContent = () => {
  const { success, error } = useMigrations(writerDb, migrations);
  const fonts = useAppFonts();
  const { incrementLaunchCount } = useAppLaunchStore();
  useSyncQueries({ queryClient });
  usePostHogScreens();
  useAutoApplyUpdates();
  useCloseShareSheetOnLink();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);

  useEffect(() => {
    applyColorScheme(isDarkMode);
  }, [isDarkMode]);

  const isTablet = Device.deviceType === Device.DeviceType.TABLET;

  useEffect(() => {
    if (success) {
      incrementLaunchCount();
    }
  }, [success, incrementLaunchCount]);

  if (error) {
    return <AppErrorScreen {...MIGRATION_ERROR_COPY} error={error} source="sqlite-migration" />;
  }

  if (!success || fonts === 'loading') return null;

  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={<ActivityIndicator size="small" />}>
        <SQLiteProvider
          databaseName={DATABASE_NAME}
          onInit={configureConnection}
          options={{ enableChangeListener: true }}
          useSuspense
        >
          <GestureHandlerRootView
            style={{ flex: 1, backgroundColor: getTheme(isDarkMode).background }}
          >
            <ThemeProvider value={navigationTheme(isDarkMode)}>
              <SheetProvider>
                <VersionCheckProvider>
                  <SectionBoundary name="push-notifications">
                    <PushNotificationsInitializer />
                  </SectionBoundary>
                  <SectionBoundary name="nearby-alerts">
                    <NearbyAlertsInitializer />
                  </SectionBoundary>
                  <SectionBoundary name="personal-notifications">
                    <PersonalNotificationsInitializer />
                  </SectionBoundary>
                  <SectionBoundary name="home-widgets">
                    <HomeWidgetsInitializer />
                  </SectionBoundary>
                  <SectionBoundary name="quick-actions">
                    <QuickActionsInitializer />
                  </SectionBoundary>
                  <Stack
                    unstable_nativeProps={stackContainerProps}
                    screenOptions={{
                      headerShown: false,
                      contentStyle: {
                        backgroundColor: getTheme(isDarkMode).background,
                      },
                      gestureEnabled: true,
                    }}
                  >
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

                    <Stack.Screen
                      name="location_generic/[location]"
                      options={{
                        presentation: isTablet ? 'card' : 'modal',
                        sheetGrabberVisible: true,
                        headerShown: false,
                        animation: 'slide_from_bottom',
                      }}
                    />
                    <Stack.Screen
                      name="food/[food]"
                      options={{
                        presentation: isTablet ? 'card' : 'modal',
                        sheetGrabberVisible: true,
                        headerShown: false,
                      }}
                    />

                    <Stack.Screen
                      name="nearby"
                      options={{
                        presentation: isTablet ? 'card' : 'formSheet',
                        sheetGrabberVisible: true,
                        sheetAllowedDetents: 'fitToContents',
                        headerShown: false,
                      }}
                    />

                    <Stack.Screen
                      name="crowd"
                      options={{
                        presentation: 'formSheet',
                        sheetGrabberVisible: true,
                        sheetAllowedDetents: 'fitToContents',
                        headerShown: false,
                        contentStyle: { backgroundColor: getTheme(isDarkMode).sheet },
                      }}
                    />

                    <Stack.Screen
                      name="event"
                      options={{
                        presentation: 'formSheet',
                        sheetGrabberVisible: true,
                        sheetAllowedDetents: 'fitToContents',
                        headerShown: false,
                        contentStyle: { backgroundColor: getTheme(isDarkMode).sheet },
                      }}
                    />

                    <Stack.Screen
                      name="report"
                      options={{
                        presentation: 'formSheet',
                        sheetGrabberVisible: true,
                        sheetAllowedDetents: 'fitToContents',
                        headerShown: false,
                        contentStyle: { backgroundColor: getTheme(isDarkMode).sheet },
                      }}
                    />

                    <Stack.Screen
                      name="dish/[food]"
                      options={{
                        headerShown: false,
                        fullScreenGestureEnabled: false,
                      }}
                    />

                    <Stack.Screen name="shared" options={{ animation: 'fade' }} />

                    <Stack.Screen
                      name="year-in-food"
                      options={{
                        presentation: 'fullScreenModal',
                        animation: 'fade',
                        headerShown: false,
                        statusBarStyle: 'light',
                        gestureEnabled: false,
                      }}
                    />

                    <Stack.Screen
                      name="favorites"
                      options={{
                        headerShown: false,
                        fullScreenGestureEnabled: false,
                      }}
                    />

                    <Stack.Screen
                      name="events"
                      options={{
                        headerShown: false,
                        fullScreenGestureEnabled: false,
                      }}
                    />

                    <Stack.Screen
                      name="meal-plan"
                      options={{
                        headerShown: false,
                        fullScreenGestureEnabled: false,
                      }}
                    />
                    <Stack.Screen
                      name="location/[location]"
                      options={{
                        headerShown: false,
                        fullScreenGestureEnabled: false,
                      }}
                    />
                  </Stack>
                </VersionCheckProvider>
              </SheetProvider>
            </ThemeProvider>
          </GestureHandlerRootView>
        </SQLiteProvider>
      </Suspense>
    </QueryClientProvider>
  );
};

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <AppErrorScreen
      title="Something went wrong"
      message="This screen hit an error. Try again, or restart the app if it keeps happening."
      error={error}
      source="router-error-boundary"
      onRetry={retry}
    />
  );
}

export default function Layout() {
  if (!posthogClient) {
    return <AppContent />;
  }

  return (
    <PostHogProvider
      client={posthogClient}
      autocapture={POSTHOG_CONFIG.autocapture}
      debug={POSTHOG_CONFIG.debug}
    >
      <AppContent />
    </PostHogProvider>
  );
}
