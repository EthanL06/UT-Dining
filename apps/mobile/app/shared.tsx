import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '~/components/ui/PressableScale';
import { SkeletonBar, SkeletonGroupedSection, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useShareLink } from '~/hooks/useShareLink';
import { analytics } from '~/services/analytics/posthog';
import { type ShareBase, type ShareDish, shareTargetFromParam } from '~/utils/shareLink';
import { useTheme } from '~/utils/theme';

const open = (base: ShareBase | null, dish: ShareDish | null) => {
  if (!router.canGoBack()) {
    router.replace('/');
    if (base) router.push(base);
  } else if (base) {
    router.replace(base);
  } else {
    router.back();
  }
  if (dish) {
    router.push({ pathname: '/dish/[food]', params: { ...dish, favorite: 'false' } });
  }
};

export default function SharedLink() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { path } = useLocalSearchParams<{ path?: string }>();
  const target = shareTargetFromParam(path);
  const resolution = useShareLink(target);
  const opened = useRef(false);
  const missing = resolution.status === 'missing';

  useEffect(() => {
    if (resolution.status !== 'ready' || opened.current) return;
    opened.current = true;
    analytics.capture('share_link_opened', { kind: target?.kind ?? 'unknown', found: true });
    open(resolution.base, resolution.dish);
  }, [resolution, target?.kind]);

  useEffect(() => {
    if (resolution.status !== 'missing') return;
    analytics.capture('share_link_opened', { kind: target?.kind ?? 'unknown', found: false });
  }, [resolution.status, target?.kind]);

  const body = () => {
    switch (resolution.status) {
      case 'loading':
      case 'ready':
        return (
          <SkeletonPulse label="Opening link" testID="shared-link-loading">
            <SkeletonBar
              width="60%"
              height={28}
              style={{ marginHorizontal: 20, marginBottom: 20 }}
            />
            <SkeletonGroupedSection rows={4} />
          </SkeletonPulse>
        );
      case 'missing':
        return (
          <View
            className="flex-1 items-center justify-center gap-y-4 px-8"
            testID="shared-link-missing"
          >
            <Text variant="headline" className="text-center">
              {resolution.message}
            </Text>
            <PressableScale
              testID="shared-link-open"
              accessibilityRole="button"
              onPress={() => open(resolution.base, null)}
              className="h-11 items-center justify-center rounded-full px-5"
              style={{ backgroundColor: theme.tint }}
            >
              <Text variant="subheadline" emphasized tone="onTint">
                {resolution.base ? `Open ${resolution.base.params.location}` : 'Go to Home'}
              </Text>
            </PressableScale>
          </View>
        );
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'UT Dining',
          headerShown: missing,
          headerTransparent: true,
          unstable_headerLeftItems: () =>
            missing && !router.canGoBack()
              ? [
                  {
                    type: 'button' as const,
                    label: 'Close',
                    identifier: 'shared-link-close',
                    icon: { type: 'sfSymbol' as const, name: 'xmark' as const },
                    tintColor: theme.label,
                    onPress: () => open(resolution.base, null),
                  },
                ]
              : [],
        }}
      />
      <View
        style={{
          flex: 1,
          paddingTop: missing ? 0 : insets.top + 24,
          backgroundColor: theme.background,
        }}
      >
        {body()}
      </View>
    </>
  );
}
