import { StyleSheet, View } from 'react-native';
import Reanimated, { FadeOut, SlideInUp } from 'react-native-reanimated';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import type { OnboardingBanner as Banner } from '~/utils/onboardingSteps';
import { IOS_EASE } from './OnboardingBackdrop';

const icon = require('~/assets/onboarding/icon.webp');

type Props = {
  banner: Banner;
  top: number;
  isDarkMode: boolean;
};

export const OnboardingBanner = ({ banner, top, isDarkMode }: Props) => {
  const titleColor = isDarkMode ? '#FFFFFF' : '#111111';
  const secondary = isDarkMode ? 'rgba(235,235,245,0.6)' : 'rgba(60,60,67,0.6)';

  return (
    <Reanimated.View
      entering={SlideInUp.delay(300).duration(550).easing(IOS_EASE)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      accessibilityLabel={`Example notification. ${banner.title}. ${banner.body}`}
      style={[
        styles.banner,
        {
          top,
          backgroundColor: isDarkMode ? 'rgba(44,44,46,0.96)' : 'rgba(246,246,246,0.97)',
        },
      ]}
    >
      <Image source={icon} style={styles.icon} contentFit="cover" />
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            variant="subheadline"
            emphasized
            color={titleColor}
            numberOfLines={1}
            style={styles.title}
          >
            {banner.title}
          </Text>
          <Text variant="footnote" color={secondary}>
            now
          </Text>
        </View>
        <Text variant="subheadline" color={titleColor} numberOfLines={2}>
          {banner.body}
        </Text>
      </View>
    </Reanimated.View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
  icon: { width: 38, height: 38, borderRadius: 9 },
  content: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1 },
});
