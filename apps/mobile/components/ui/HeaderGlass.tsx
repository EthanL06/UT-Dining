import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '~/utils/theme';
import { GlassButton } from './Glass';

const HEADER_BUTTON_SIZE = 44;
export const HEADER_EDGE_NUDGE = 4;

export const HeaderGlassButton = ({
  testID,
  accessibilityLabel,
  onPress,
  style,
  tintColor,
  children,
}: {
  testID: string;
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  tintColor?: string;
  children: ReactNode;
}) => {
  const theme = useTheme();

  return (
    <GlassButton
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      size={HEADER_BUTTON_SIZE}
      fallbackColor={tintColor ?? theme.card}
      tintColor={tintColor}
      onPress={onPress}
      style={style}
    >
      {children}
    </GlassButton>
  );
};

const HeaderBackButton = () => {
  const theme = useTheme();

  return (
    <HeaderGlassButton
      testID="BackButton"
      accessibilityLabel="Back"
      onPress={() => router.back()}
      style={{ transform: [{ translateX: -HEADER_EDGE_NUDGE }] }}
    >
      <ChevronLeft size={26} color={theme.label} style={{ marginLeft: -2 }} />
    </HeaderGlassButton>
  );
};

export const headerGlassItem = (element: ReactElement) => ({
  type: 'custom' as const,
  hidesSharedBackground: true,
  element,
});

export const headerGlassBackOptions =
  Platform.OS === 'ios'
    ? {
        headerBackVisible: false,
        unstable_headerLeftItems: ({ canGoBack }: { canGoBack?: boolean }) =>
          canGoBack ? [headerGlassItem(<HeaderBackButton />)] : [],
      }
    : {};
