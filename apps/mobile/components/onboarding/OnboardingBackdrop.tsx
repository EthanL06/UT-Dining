import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Image } from '~/components/ui/Image';
import {
  ONBOARDING_SCREENS,
  type OnboardingFrame,
  type OnboardingScreenKey,
  SCREENSHOT_ASPECT,
} from '~/utils/onboardingSteps';

export const IOS_EASE = Easing.bezier(0.32, 0.72, 0, 1);
const MOVE = { duration: 550, easing: IOS_EASE };
const FADE = { duration: 350, easing: Easing.inOut(Easing.ease) };

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

const SCREENSHOTS: Record<OnboardingScreenKey, { light: number; dark: number }> = {
  home: {
    light: require('~/assets/onboarding/home.webp'),
    dark: require('~/assets/onboarding/home-dark.webp'),
  },
  menu: {
    light: require('~/assets/onboarding/menu-j2.webp'),
    dark: require('~/assets/onboarding/menu-j2-dark.webp'),
  },
  map: {
    light: require('~/assets/onboarding/map.webp'),
    dark: require('~/assets/onboarding/map-dark.webp'),
  },
  food: {
    light: require('~/assets/onboarding/food.webp'),
    dark: require('~/assets/onboarding/food-dark.webp'),
  },
  notifications: {
    light: require('~/assets/onboarding/notifications.webp'),
    dark: require('~/assets/onboarding/notifications-dark.webp'),
  },
};

type ScreenshotProps = {
  screen: OnboardingScreenKey;
  visible: boolean;
  shift: number;
  width: number;
  isDarkMode: boolean;
};

const Screenshot = ({ screen, visible, shift, width, isDarkMode }: ScreenshotProps) => {
  const opacity = useSharedValue(visible ? 1 : 0);
  const translateY = useSharedValue(visible ? shift : 0);

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, FADE);
    if (visible) translateY.value = withTiming(shift, MOVE);
  }, [visible, shift, opacity, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const source = SCREENSHOTS[screen];

  return (
    <Reanimated.View pointerEvents="none" style={[styles.shot, style]}>
      <Image
        source={isDarkMode ? source.dark : source.light}
        style={{ width, height: width * SCREENSHOT_ASPECT }}
        contentFit="cover"
        transition={0}
        accessibilityIgnoresInvertColors
      />
    </Reanimated.View>
  );
};

type Props = {
  screen: OnboardingScreenKey;
  frame: OnboardingFrame;
  width: number;
  isDarkMode: boolean;
};

export const OnboardingBackdrop = ({ screen, frame, width, isDarkMode }: Props) => {
  const x = useSharedValue(frame.spotlight.x);
  const y = useSharedValue(frame.spotlight.y);
  const w = useSharedValue(frame.spotlight.width);
  const h = useSharedValue(frame.spotlight.height);
  const radius = useSharedValue(frame.spotlight.radius);
  const dim = useSharedValue(frame.dim);

  useEffect(() => {
    x.value = withTiming(frame.spotlight.x, MOVE);
    y.value = withTiming(frame.spotlight.y, MOVE);
    w.value = withTiming(frame.spotlight.width, MOVE);
    h.value = withTiming(frame.spotlight.height, MOVE);
    radius.value = withTiming(frame.spotlight.radius, MOVE);
    dim.value = withTiming(frame.dim, { duration: 450 });
  }, [frame, x, y, w, h, radius, dim]);

  const { height } = useWindowDimensions();

  const spotlightProps = useAnimatedProps(() => {
    const r = Math.min(radius.value, w.value / 2, h.value / 2);
    const left = x.value;
    const top = y.value;
    const right = x.value + w.value;
    const bottom = y.value + h.value;
    const hole =
      w.value <= 0 || h.value <= 0
        ? ''
        : `M${left + r} ${top}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}V${bottom - r}A${r} ${r} 0 0 1 ${right - r} ${bottom}H${left + r}A${r} ${r} 0 0 1 ${left} ${bottom - r}V${top + r}A${r} ${r} 0 0 1 ${left + r} ${top}Z`;
    return { d: `M0 0H${width}V${height}H0Z${hole}` };
  });

  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[StyleSheet.absoluteFill, { backgroundColor: isDarkMode ? '#000000' : '#F2F2F7' }]}
    >
      {ONBOARDING_SCREENS.map((key) => (
        <Screenshot
          key={key}
          screen={key}
          visible={key === screen}
          shift={key === screen ? frame.shift : 0}
          width={width}
          isDarkMode={isDarkMode}
        />
      ))}
      <Reanimated.View style={[StyleSheet.absoluteFill, dimStyle]}>
        <Svg width={width} height={height}>
          <AnimatedPath animatedProps={spotlightProps} fill="#000000" fillRule="evenodd" />
        </Svg>
      </Reanimated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  shot: { position: 'absolute', left: 0, top: 0 },
});
