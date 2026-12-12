import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { RowSeparator } from '~/components/ui/Separator';
import { Switch } from '~/components/ui/Switch';
import { Text } from '~/components/ui/Text';

import { useSettingsStore } from '~/store/useSettingsStore';
import { getColor } from '~/utils/colors';
import { useTheme } from '~/utils/theme';
import { statusDotTone } from '~/utils/time';

export const GroupedSection = ({
  header,
  footer,
  surface = 'screen',
  children,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  surface?: 'screen' | 'sheet';
  children: ReactNode;
}) => {
  const theme = useTheme();

  return (
    <View className="mb-5">
      {header !== undefined &&
        (typeof header === 'string' ? (
          <Text variant="footnote" tone="secondary" className="mx-9 mb-1.5">
            {header}
          </Text>
        ) : (
          header
        ))}
      <View
        className="mx-4 overflow-hidden"
        style={{
          backgroundColor: surface === 'sheet' ? theme.sheetCard : theme.card,
          borderRadius: 26,
          borderCurve: 'continuous',
        }}
      >
        {children}
      </View>
      {footer !== undefined &&
        (typeof footer === 'string' ? (
          <Text variant="footnote" tone="secondary" className="mx-9 mt-1.5">
            {footer}
          </Text>
        ) : (
          footer
        ))}
    </View>
  );
};

type GroupedRowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  detail?: string;
  showChevron?: boolean;
  isFirst?: boolean;
  separatorInset?: number;
  titleColor?: string;
  multilineSubtitle?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  testID?: string;
  detailTestID?: string;
  selected?: boolean;
  pressed?: boolean;
};

export const GroupedRow = ({
  title,
  subtitle,
  leading,
  trailing,
  detail,
  showChevron = false,
  isFirst = false,
  separatorInset = 16,
  titleColor,
  multilineSubtitle = false,
  onPress,
  onLongPress,
  disabled,
  testID,
  detailTestID,
  selected,
  pressed: pressedFromParent = false,
}: GroupedRowProps) => {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      accessible={!!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || !onPress}
    >
      {({ pressed }) => (
        <View
          style={{ backgroundColor: pressed || pressedFromParent ? theme.fill : 'transparent' }}
        >
          {!isFirst && <RowSeparator inset={separatorInset} />}
          <View className="min-h-[52px] flex-row items-center gap-x-3 px-4 py-2.5">
            {leading}
            <View className="flex-1">
              {typeof title === 'string' ? (
                <Text numberOfLines={1} color={titleColor}>
                  {title}
                </Text>
              ) : (
                title
              )}
              {subtitle !== undefined &&
                (typeof subtitle === 'string' ? (
                  <Text
                    variant="subheadline"
                    tone="secondary"
                    numberOfLines={multilineSubtitle ? undefined : 1}
                    className="mt-0.5"
                  >
                    {subtitle}
                  </Text>
                ) : (
                  subtitle
                ))}
            </View>
            {detail !== undefined && (
              <Text variant="subheadline" tone="secondary" testID={detailTestID}>
                {detail}
              </Text>
            )}
            {trailing}
            {showChevron && <ChevronRight size={17} color={theme.tertiaryLabel} />}
          </View>
        </View>
      )}
    </Pressable>
  );
};

export const ICON_ROW_INSET = 58;

export const IconRow = ({
  Icon,
  color,
  separatorInset = ICON_ROW_INSET,
  ...row
}: Omit<GroupedRowProps, 'leading'> & { Icon: LucideIcon; color: string }) => (
  <GroupedRow
    {...row}
    separatorInset={separatorInset}
    leading={<IconSquare Icon={Icon} color={color} />}
  />
);

export const IconToggleRow = ({
  title,
  subtitle,
  Icon,
  color,
  value,
  onValueChange,
  isFirst,
  separatorInset,
  testID,
  switchTestID,
}: {
  title: string;
  subtitle?: string;
  Icon: LucideIcon;
  color: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  isFirst?: boolean;
  separatorInset?: number;
  testID?: string;
  switchTestID?: string;
}) => (
  <IconRow
    testID={testID}
    isFirst={isFirst}
    separatorInset={separatorInset}
    Icon={Icon}
    color={color}
    title={title}
    subtitle={subtitle}
    multilineSubtitle
    trailing={
      <Switch
        testID={switchTestID}
        accessibilityLabel={title}
        value={value}
        onValueChange={onValueChange}
      />
    }
  />
);

export const IconSquare = ({ Icon, color }: { Icon: LucideIcon; color: string }) => (
  <View
    className="size-[30px] items-center justify-center"
    style={{ backgroundColor: color, borderRadius: 7, borderCurve: 'continuous' }}
  >
    <Icon size={17} color="#FFFFFF" />
  </View>
);

const PULSE_MS = 2200;

const PulsingStatusDot = ({
  tone,
  isColorBlindMode,
}: {
  tone: 'open' | 'closingSoon';
  isColorBlindMode: boolean;
}) => {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  const pulsing = !reduceMotion;

  useEffect(() => {
    if (!pulsing) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) }),
      -1,
      false,
    );
    return () => cancelAnimation(pulse);
  }, [pulsing, pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: pulse.value === 0 ? 0 : 0.45 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.4 }],
  }));

  const color = getColor(
    tone === 'closingSoon' ? 'status-closing' : 'status-open',
    isColorBlindMode,
  );
  return (
    <View
      testID={tone === 'closingSoon' ? 'status-dot-closing' : 'status-dot-open'}
      className="size-[9px] items-center justify-center"
    >
      <Reanimated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', width: 9, height: 9, borderRadius: 4.5, backgroundColor: color },
          haloStyle,
        ]}
      />
      <View className="size-[9px] rounded-full" style={{ backgroundColor: color }} />
    </View>
  );
};

export const StatusDot = ({
  open,
  closesInMinutes = null,
}: {
  open: boolean;
  closesInMinutes?: number | null;
}) => {
  const isColorBlindMode = useSettingsStore((state) => state.isColorBlindMode);
  const theme = useTheme();
  const tone = statusDotTone(open, closesInMinutes);

  if (tone === 'closed') {
    return (
      <View
        testID="status-dot-closed"
        className="size-[9px] rounded-full"
        style={{ borderWidth: 1.5, borderColor: theme.secondaryLabel }}
      />
    );
  }

  return <PulsingStatusDot tone={tone} isColorBlindMode={isColorBlindMode} />;
};
