import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '~/utils/theme';

const LIGHT_REVEAL_DELAY_MS = 150;
const DARK_REVEAL_DELAY_MS = 380;
const REVEAL_MS = 220;
const FALLBACK_REVEAL_MS = 1500;

export const useMapCover = (isDarkMode: boolean) => {
  const opacity = useSharedValue(1);
  const isFocused = useIsFocused();
  const focused = useRef(isFocused);
  const mapReady = useRef(false);
  const fallback = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealDelay = isDarkMode ? DARK_REVEAL_DELAY_MS : LIGHT_REVEAL_DELAY_MS;

  const fade = useCallback(
    (delay: number) => {
      if (fallback.current) clearTimeout(fallback.current);
      fallback.current = null;
      if (opacity.value === 0) return;
      opacity.value = withDelay(delay, withTiming(0, { duration: REVEAL_MS }));
    },
    [opacity],
  );

  const reveal = useCallback(() => {
    mapReady.current = true;
    if (focused.current) fade(revealDelay);
  }, [fade, revealDelay]);

  useEffect(() => {
    focused.current = isFocused;
    if (!isFocused) return;
    if (mapReady.current) {
      fade(revealDelay);
      return;
    }
    fallback.current = setTimeout(() => fade(0), FALLBACK_REVEAL_MS);
    return () => {
      if (fallback.current) clearTimeout(fallback.current);
      fallback.current = null;
    };
  }, [isFocused, fade, revealDelay]);

  return { opacity, reveal };
};

export const MapCover = ({ opacity }: { opacity: SharedValue<number> }) => {
  const theme = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Reanimated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }, style]}
    />
  );
};
