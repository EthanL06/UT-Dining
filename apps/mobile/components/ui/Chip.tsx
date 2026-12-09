import type { ReactNode } from 'react';
import { View } from 'react-native';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ChipSize = 'xs' | 'sm' | 'md';
export type ChipSurface = 'fill' | 'sheet' | 'card' | 'outlined' | 'tinted';
export type ChipRole = 'button' | 'radio' | 'switch';

const HEIGHT: Record<ChipSize, number> = { xs: 32, sm: 34, md: 40 };

export const useChipColors = (selected: boolean, surface: ChipSurface = 'fill') => {
  const theme = useTheme();
  if (selected) return { background: theme.tint, foreground: '#FFFFFF', border: undefined };
  switch (surface) {
    case 'fill':
      return { background: theme.fill, foreground: theme.label, border: undefined };
    case 'sheet':
      return { background: theme.sheetCard, foreground: theme.label, border: undefined };
    case 'card':
      return { background: theme.card, foreground: theme.tint, border: undefined };
    case 'outlined':
      return { background: theme.card, foreground: theme.tint, border: theme.separator };
    case 'tinted':
      return { background: theme.tintSoft, foreground: theme.tint, border: undefined };
  }
};

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: ChipSize;
  surface?: ChipSurface;
  role?: ChipRole;
  leading?: ReactNode;
  leadingCircle?: boolean;
  trailing?: ReactNode;
  disabled?: boolean;
  emphasized?: boolean;
  labelColor?: string;
  testID?: string;
  accessibilityLabel?: string;
  hitSlop?: number;
  grow?: boolean;
};

export const Chip = ({
  label,
  selected = false,
  onPress,
  size = 'sm',
  surface = 'fill',
  role = 'button',
  leading,
  leadingCircle = false,
  trailing,
  disabled = false,
  emphasized = true,
  labelColor,
  testID,
  accessibilityLabel,
  hitSlop,
  grow = false,
}: ChipProps) => {
  const colors = useChipColors(selected, surface);
  const padding = grow
    ? 'flex-1 justify-center px-1'
    : size === 'xs'
      ? 'px-3'
      : `pr-3.5 ${leading && leadingCircle ? 'pl-1.5' : 'pl-3.5'}`;
  const className = `flex-row items-center gap-x-1.5 rounded-full ${padding}`;
  const style = {
    height: HEIGHT[size],
    backgroundColor: colors.background,
    borderWidth: colors.border ? 1 : 0,
    borderColor: colors.border,
    opacity: disabled ? 0.5 : 1,
  };
  const content = (
    <>
      {leading}
      <Text
        variant={size === 'xs' ? 'footnote' : 'subheadline'}
        emphasized={emphasized}
        color={labelColor ?? colors.foreground}
      >
        {label}
      </Text>
      {trailing}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} className={className} style={style}>
        {content}
      </View>
    );
  }

  const state = role === 'switch' ? { checked: selected, disabled } : { selected, disabled };

  return (
    <PressableScale
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={state}
      hitSlop={hitSlop}
      disabled={disabled}
      onPress={() => {
        if (!(role === 'radio' && selected)) haptics.selection();
        onPress();
      }}
      className={className}
      style={style}
    >
      {content}
    </PressableScale>
  );
};
