import type { LucideIcon } from 'lucide-react-native';
import { isValidElement, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { useSettingsStore } from '~/store/useSettingsStore';
import { COLORS } from '~/utils/colors';
import { type Theme, useTheme } from '~/utils/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';
export type ButtonVariant = 'primary' | 'secondary' | 'tinted' | 'sheet' | 'brand' | 'muted';

const HEIGHT: Record<ButtonSize, number> = { sm: 36, md: 44, lg: 48, xl: 52 };
const PADDING: Record<ButtonSize, string> = { sm: 'px-4', md: 'px-5', lg: 'px-4', xl: 'px-6' };
const ICON_SIZE: Record<ButtonSize, number> = { sm: 15, md: 17, lg: 18, xl: 19 };

const variantColors = (theme: Theme, variant: ButtonVariant, isDarkMode: boolean) => {
  switch (variant) {
    case 'primary':
      return { background: theme.tint, foreground: '#FFFFFF' };
    case 'secondary':
      return { background: theme.fill, foreground: theme.label };
    case 'tinted':
      return { background: theme.tintSoft, foreground: theme.tint };
    case 'sheet':
      return { background: theme.sheetCard, foreground: theme.tint };
    case 'brand':
      return { background: COLORS['ut-burnt-orange'], foreground: '#FFFFFF' };
    case 'muted':
      return isDarkMode
        ? { background: '#404040', foreground: '#E5E7EB' }
        : { background: '#F1EFEC', foreground: '#3A3F48' };
  }
};

const ButtonLabel = ({
  size,
  color,
  emphasized,
  children,
}: {
  size: ButtonSize;
  color: string;
  emphasized: boolean;
  children: string;
}) => {
  switch (size) {
    case 'sm':
    case 'md':
      return (
        <Text variant="subheadline" emphasized={emphasized} color={color} className="text-center">
          {children}
        </Text>
      );
    case 'lg':
      return (
        <Text variant="callout" emphasized={emphasized} color={color} className="text-center">
          {children}
        </Text>
      );
    case 'xl':
      return (
        <Text variant="headline" color={color} className="text-center">
          {children}
        </Text>
      );
  }
};

export type ButtonProps = {
  label: string;
  onPress: () => void;
  size?: ButtonSize;
  variant?: ButtonVariant;
  icon?: LucideIcon | ReactNode;
  fullWidth?: boolean;
  disabled?: boolean;
  busy?: boolean;
  emphasized?: boolean;
  labelColor?: string;
  testID?: string;
  accessibilityLabel?: string;
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
};

export const Button = ({
  label,
  onPress,
  size = 'md',
  variant = 'primary',
  icon,
  fullWidth = false,
  disabled = false,
  busy = false,
  emphasized = true,
  labelColor,
  testID,
  accessibilityLabel,
  containerStyle,
  style,
}: ButtonProps) => {
  const theme = useTheme();
  const isDarkMode = useSettingsStore((state) => state.isDarkMode);
  const colors = variantColors(theme, variant, isDarkMode);
  const color = labelColor ?? colors.foreground;
  const Icon = icon && !isValidElement(icon) ? (icon as LucideIcon) : null;

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      containerStyle={containerStyle}
      className={`flex-row items-center justify-center gap-x-2 rounded-full py-2 ${PADDING[size]} ${
        fullWidth ? '' : 'self-start'
      }`}
      style={[
        {
          minHeight: HEIGHT[size],
          backgroundColor: colors.background,
          opacity: disabled && !busy ? 0.5 : 1,
        },
        style,
      ]}
    >
      {Icon ? <Icon size={ICON_SIZE[size]} color={color} /> : isValidElement(icon) ? icon : null}
      <ButtonLabel size={size} color={color} emphasized={emphasized}>
        {label}
      </ButtonLabel>
    </PressableScale>
  );
};
