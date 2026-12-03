import { type LucideIcon, X } from 'lucide-react-native';
import { type ColorValue, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '~/utils/theme';
import { GlassButton, useLiquidGlass } from './Glass';
import { PressableScale } from './PressableScale';

export type IconButtonSize = 'sm' | 'md' | 'lg';
export type IconButtonSurface = 'glass' | 'fill' | 'sheet' | 'plain';

const DIAMETER: Record<IconButtonSize, number> = { sm: 30, md: 36, lg: 44 };
const ICON_SIZE: Record<IconButtonSize, number> = { sm: 14, md: 16, lg: 20 };
const CLOSE_STROKE: Record<IconButtonSize, number> = { sm: 3, md: 2.6, lg: 2 };
const OVER_IMAGE_FALLBACK = 'rgba(0,0,0,0.35)';

export type IconButtonProps = {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
  size?: IconButtonSize;
  surface?: IconButtonSurface;
  iconColor?: ColorValue;
  iconFill?: ColorValue;
  iconSize?: number;
  strokeWidth?: number;
  tintColor?: ColorValue;
  fallbackColor?: ColorValue;
  overImage?: boolean;
  elevated?: boolean;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
};

export const IconButton = ({
  icon: Icon,
  accessibilityLabel,
  onPress,
  testID,
  size = 'md',
  surface = 'fill',
  iconColor,
  iconFill,
  iconSize,
  strokeWidth,
  tintColor,
  fallbackColor,
  overImage = false,
  elevated = false,
  hitSlop,
  style,
}: IconButtonProps) => {
  const theme = useTheme();
  const hasGlass = useLiquidGlass();
  const diameter = DIAMETER[size];
  const slop = hitSlop ?? (size === 'lg' ? undefined : 8);
  const defaultColor = surface === 'glass' ? theme.label : theme.secondaryLabel;
  const color = overImage && !hasGlass ? '#FFFFFF' : (iconColor ?? defaultColor);
  const glyph = (
    <Icon
      size={iconSize ?? ICON_SIZE[size]}
      color={color}
      fill={iconFill ?? 'none'}
      strokeWidth={strokeWidth ?? 2}
    />
  );

  if (surface === 'glass') {
    return (
      <GlassButton
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        size={diameter}
        hitSlop={slop}
        fallbackColor={fallbackColor ?? tintColor ?? (overImage ? OVER_IMAGE_FALLBACK : theme.card)}
        tintColor={tintColor}
        elevated={elevated}
        onPress={onPress}
        style={style}
      >
        {glyph}
      </GlassButton>
    );
  }

  if (surface === 'plain') {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={slop}
        onPress={onPress}
        style={style}
      >
        {glyph}
      </Pressable>
    );
  }

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={slop}
      onPress={onPress}
      containerStyle={style}
      style={{
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tintColor ?? (surface === 'sheet' ? theme.sheetCard : theme.fill),
      }}
    >
      {glyph}
    </PressableScale>
  );
};

export const CloseButton = ({
  accessibilityLabel = 'Close',
  size = 'md',
  ...props
}: Omit<IconButtonProps, 'icon' | 'accessibilityLabel'> & { accessibilityLabel?: string }) => (
  <IconButton
    icon={X}
    accessibilityLabel={accessibilityLabel}
    size={size}
    strokeWidth={CLOSE_STROKE[size]}
    {...props}
  />
);
