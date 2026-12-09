import * as Updates from 'expo-updates';
import { PostHog } from 'posthog-react-native';
import { isDevVariant } from '~/utils/appVariant';
import { createErrorReportFilter, type ErrorReportContext } from '~/utils/errorReports';
import { currentScreen } from './screen';

type PostHogEventProperties = Parameters<PostHog['capture']>[1];

export const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
const IS_DEV = __DEV__;

const errorReportContext = (): ErrorReportContext => ({
  screen: currentScreen(),
  updateId: Updates.updateId ?? null,
  updateChannel: Updates.channel ?? null,
  runtimeVersion: Updates.runtimeVersion ?? null,
  embeddedLaunch: Updates.isEmbeddedLaunch,
  appVariant: isDevVariant ? 'development' : 'production',
});

export const POSTHOG_CONFIG = {
  apiKey: POSTHOG_API_KEY,
  options: {
    host: 'https://us.i.posthog.com',
    enableSessionReplay: false,
    disabled: IS_DEV,
    captureAppLifecycleEvents: false,
    capturePushNotificationSubscriptions: false,
    capturePushNotificationOpened: false,
    rageClickConfig: { enabled: false },
    errorTracking: {
      autocapture: {
        uncaughtExceptions: true,
        unhandledRejections: true,
        nativeCrashes: true,
      },
    },
    before_send: createErrorReportFilter(errorReportContext),
  },
  autocapture: {
    captureScreens: false,
    captureTouches: false,
  },
  debug: false,
} as const;

function getSafePostHog(posthog: PostHog | undefined) {
  return {
    screen: (name?: string, properties?: PostHogEventProperties) => {
      if (posthog && name) {
        void posthog.screen(name, properties);
      }
    },
    capture: (eventName: string, properties?: PostHogEventProperties) => {
      if (posthog) {
        posthog.capture(eventName, properties);
      }
    },
    track: (eventName: string, properties?: PostHogEventProperties) => {
      if (posthog) {
        posthog.capture(eventName, properties);
      }
    },
  };
}

export const posthogClient = POSTHOG_API_KEY
  ? new PostHog(POSTHOG_API_KEY, POSTHOG_CONFIG.options)
  : undefined;

void posthogClient?.register({ update_id: Updates.updateId ?? null });

export const analytics = getSafePostHog(posthogClient);
