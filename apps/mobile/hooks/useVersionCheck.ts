import * as Application from 'expo-application';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { analytics as posthog } from '~/services/analytics/posthog';
import { APP_STORE_URL, fetchAppStoreRelease } from '~/services/appStore/appStore';
import { getAppInformation } from '~/services/database/database';
import {
  refreshChangelog,
  useChangelogPromptStore,
  useChangelogStore,
} from '~/store/useChangelogStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { isDevVariant } from '~/utils/appVariant';
import { log } from '~/utils/log';
import { isNewerRelease, isNewerVersion, whatsNewVersion } from '~/utils/version';
import { useDatabase } from './useDatabase';

const PRODUCTION_BUNDLE_ID = 'com.ethanl06.ut-dining';
const APP_STORE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export const useVersionCheck = () => {
  const db = useDatabase();
  const lastAppStoreCheckRef = useRef(0);
  const launchedWithOnboardingDone = useRef(useOnboardingStore.getState().isOnboardingComplete);

  const checkForUpdate = useCallback(async () => {
    const currentVersion = Application.nativeApplicationVersion;
    if (!currentVersion || __DEV__) return false;
    if (useChangelogPromptStore.getState().prompt) return true;

    try {
      const appInfo = await getAppInformation(db);
      const requiredVersion = appInfo?.app_version;
      const updateRequired = !!requiredVersion && isNewerVersion(currentVersion, requiredVersion);

      if (updateRequired) {
        posthog.capture('version_check_performed', {
          current_version: currentVersion,
          latest_version: requiredVersion ?? '',
          update_required: true,
        });
      }

      const dismissedInDev =
        isDevVariant && useChangelogStore.getState().ignoredUpdateVersion === requiredVersion;

      if (updateRequired && requiredVersion && !dismissedInDev) {
        useChangelogPromptStore.getState().showPrompt({
          kind: 'update',
          version: requiredVersion,
          required: true,
          releaseNotes: null,
          message: appInfo?.update_message ?? null,
        });
        return true;
      }
    } catch (error) {
      posthog.capture('version_check_error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    if (Application.applicationId !== PRODUCTION_BUNDLE_ID) return false;
    if (Date.now() - lastAppStoreCheckRef.current < APP_STORE_CHECK_INTERVAL_MS) return false;
    lastAppStoreCheckRef.current = Date.now();

    try {
      const release = await fetchAppStoreRelease();
      if (!release || !isNewerRelease(currentVersion, release.version)) return false;
      if (useChangelogStore.getState().ignoredUpdateVersion === release.version) return false;

      useChangelogPromptStore.getState().showPrompt({
        kind: 'update',
        version: release.version,
        required: false,
        releaseNotes: release.releaseNotes,
      });
      return true;
    } catch (error) {
      log.warn('App Store version check failed', { error });
      return false;
    }
  }, [db]);

  const checkWhatsNew = useCallback(async (changelogLoaded: boolean, isReturningUser: boolean) => {
    const currentVersion = Application.nativeApplicationVersion;
    if (!currentVersion) return;

    const { lastSeenVersion, markVersionSeen } = useChangelogStore.getState();
    if (lastSeenVersion === currentVersion) return;

    if (!isReturningUser) {
      markVersionSeen(currentVersion);
      return;
    }

    const versions = useChangelogStore.getState().entries.map((entry) => entry.version);
    const version = whatsNewVersion(currentVersion, lastSeenVersion, versions);
    if (!version) {
      if (changelogLoaded) markVersionSeen(currentVersion);
      return;
    }

    if (useChangelogPromptStore.getState().prompt) return;

    useChangelogPromptStore.getState().showPrompt({ kind: 'whats-new', version });
  }, []);

  useEffect(() => {
    const runChecks = async () => {
      const isReturningUser = launchedWithOnboardingDone.current;
      const changelogLoaded = await refreshChangelog();
      const shown = await checkForUpdate();
      if (!shown) await checkWhatsNew(changelogLoaded, isReturningUser);
    };

    void runChecks();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') void runChecks();
    });
    return () => subscription.remove();
  }, [checkForUpdate, checkWhatsNew]);

  const openAppStore = useCallback(async (version: string) => {
    posthog.capture('update_button_pressed', {
      platform: Platform.OS,
      app_store_url: APP_STORE_URL ?? '',
      version,
    });

    if (!APP_STORE_URL) return;
    try {
      await Linking.openURL(APP_STORE_URL);
    } catch (error) {
      posthog.capture('update_button_error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }, []);

  const handleUpdate = useCallback(
    (version: string) => {
      const prompt = useChangelogPromptStore.getState().prompt;
      if (!(prompt?.kind === 'update' && prompt.required)) {
        useChangelogPromptStore.getState().hidePrompt();
      }
      void openAppStore(version);
    },
    [openAppStore],
  );

  const handleIgnore = useCallback((version: string) => {
    const { prompt, hidePrompt } = useChangelogPromptStore.getState();
    hidePrompt();
    if (prompt?.preview) return;
    posthog.capture('update_ignored', { version });
    useChangelogStore.getState().ignoreUpdate(version);
  }, []);

  const handleDismissWhatsNew = useCallback((version: string) => {
    const { prompt, hidePrompt } = useChangelogPromptStore.getState();
    hidePrompt();
    if (prompt?.preview) return;
    useChangelogStore.getState().markVersionSeen(version);
  }, []);

  return { handleUpdate, handleIgnore, handleDismissWhatsNew };
};
