import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { type ReactNode, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  type ColorValue,
  type Insets,
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useSettingsStore } from '~/store/useSettingsStore';

const isGlassSupported = Platform.OS === 'ios' && isLiquidGlassAvailable();

const useReduceTransparency = () => {
  const [isReduced, setIsReduced] = useState(false);

  useEffect(() => {
    if (!isGlassSupported) return;
    let isMounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((value) => {
        if (isMounted) setIsReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setIsReduced,
    );
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return isReduced;
};

export const AnimatedGlassView = Reanimated.createAnimatedComponent(GlassView);

export const useLiquidGlass = () => {
  const isReduced = useReduceTransparency();
  return isGlassSupported && !isReduced;
};

export const GlassSurface = ({
  fallbackColor,
  isInteractive = false,
  tintColor,
  style,
  children,
  ...rest
}: ViewProps & {
  fallbackColor: ColorValue;
  isInteractive?: boolean;
  tintColor?: ColorValue;
}) => {
  const hasGlass = useLiquidGlass();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);

  if (!hasGlass) {
    return (
      <View style={[{ backgroundColor: fallbackColor }, style]} {...rest}>
        {children}
      </View>
    );
  }

  return (
    <GlassView
      glassEffectStyle="regular"
      isInteractive={isInteractive}
      tintColor={tintColor}
      colorScheme={isDarkMode ? 'dark' : 'light'}
      style={style}
      {...rest}
    >
      {children}
    </GlassView>
  );
};

export const GlassButton = ({
  size,
  fallbackColor,
  tintColor,
  onPress,
  testID,
  accessibilityLabel,
  hitSlop,
  elevated = false,
  disabled = false,
  style,
  children,
}: {
  size: number;
  fallbackColor: ColorValue;
  tintColor?: ColorValue;
  onPress: () => void;
  testID?: string;
  accessibilityLabel: string;
  hitSlop?: number | Insets;
  elevated?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) => {
  const radius = size / 2;
  const hasGlass = useLiquidGlass();

  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={hitSlop}
      onPress={onPress}
      style={[
        { width: size, height: size, borderRadius: radius },
        elevated && !hasGlass && styles.shadow,
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <GlassSurface
        isInteractive
        fallbackColor={fallbackColor}
        tintColor={tintColor}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        {children}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
});
