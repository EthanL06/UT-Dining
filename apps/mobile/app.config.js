import { execSync } from 'node:child_process';
import configPlugins from 'expo/config-plugins';

const { withPodfile } = configPlugins;

const VARIANT = process.env.APP_VARIANT ?? 'production';
const IS_DEV = VARIANT !== 'production';
const STAGING_CHANNEL = 'staging';
const DEV_UPDATES_ENABLED = process.env.DEV_UPDATES === '1';

const updatesConfig = () => {
  const url = 'https://u.expo.dev/005ee5ea-5ec3-4d96-af00-5d6203694b74';
  if (!IS_DEV) return { url };
  return {
    url,
    enabled: DEV_UPDATES_ENABLED,
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
    requestHeaders: { 'expo-channel-name': STAGING_CHANNEL },
  };
};

const withoutInsights = (config) =>
  withPodfile(config, (podfile) => {
    podfile.modResults.contents = podfile.modResults.contents.replace(
      /use_expo_modules!(?!\()/,
      "use_expo_modules!(exclude: ['expo-insights'])",
    );
    return podfile;
  });

const readGitCommit = () => {
  if (process.env.EAS_BUILD_GIT_COMMIT_HASH) {
    return process.env.EAS_BUILD_GIT_COMMIT_HASH.slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return null;
  }
};

export default {
  expo: {
    name: IS_DEV ? 'UT Dining (Dev)' : 'UT Dining',
    slug: 'ut-dining',
    version: '2.0.0',
    scheme: IS_DEV ? ['ut-dining', 'ut-dining-dev'] : 'ut-dining',
    web: {
      bundler: 'metro',
      output: 'static',
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          image: './assets/icons/splash-icon.png',
          imageWidth: 200,
          resizeMode: 'contain',
          backgroundColor: '#F2F2F7',
          dark: {
            image: './assets/icons/splash-icon.png',
            backgroundColor: '#000000',
          },
        },
      ],
      [
        'expo-sqlite',
        {
          enableFTS: true,
          android: {
            enableFTS: false,
          },
          ios: {
            customBuildFlags: ['-DSQLITE_ENABLE_DBSTAT_VTAB=1 -DSQLITE_ENABLE_SNAPSHOT=1'],
          },
        },
      ],
      'expo-font',
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'UT Dining uses your location to show where you are on the campus map.',
          locationAlwaysAndWhenInUsePermission:
            'UT Dining uses your location to show where you are on the map and, if you turn on Nearby Menus, to tell you when you reach an open dining hall. Your location stays on your phone.',
        },
      ],
      'expo-notifications',
      'expo-localization',
      ...(IS_DEV ? [withoutInsights] : []),
    ],
    experiments: {
      typedRoutes: true,
      tsconfigPaths: true,
    },
    orientation: 'portrait',
    icon: './assets/icons/ios-light.png',
    userInterfaceStyle: 'automatic',

    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      icon: {
        dark: './assets/icons/ios-dark.png',
        light: './assets/icons/ios-light.png',
        tinted: './assets/icons/ios-tinted.png',
      },
      bundleIdentifier: IS_DEV ? 'com.ethanl06.ut-dining.dev' : 'com.ethanl06.ut-dining',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        NSLocationWhenInUseUsageDescription:
          'UT Dining uses your location to show where you are on the campus map.',
        NSLocationAlwaysAndWhenInUseUsageDescription:
          'UT Dining uses your location to show where you are on the map and, if you turn on Nearby Menus, to tell you when you reach an open dining hall. Your location stays on your phone.',
        NSLocationAlwaysUsageDescription:
          'UT Dining uses your location to show where you are on the map and, if you turn on Nearby Menus, to tell you when you reach an open dining hall. Your location stays on your phone.',
        NSLocationUsageDescription:
          'UT Dining uses your location to show where you are on the campus map.',
      },
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/icons/adaptive-icon.png',
        backgroundColor: '#BF5700',
      },
      bundleIdentifier: IS_DEV ? 'com.ethanl06.ut-dining.dev' : 'com.ethanl06.ut-dining',
      package: 'com.ethanl06.utdining',
    },
    newArchEnabled: true,
    extra: {
      gitCommit: readGitCommit(),
      router: {
        origin: false,
      },
      eas: {
        projectId: '005ee5ea-5ec3-4d96-af00-5d6203694b74',
      },
    },
    owner: 'ethanl06',
    runtimeVersion: {
      policy: IS_DEV ? 'fingerprint' : 'appVersion',
    },
    updates: updatesConfig(),
  },
};
