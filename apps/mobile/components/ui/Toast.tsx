import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, {
  Easing,
  FadeInDown,
  FadeOutDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { type Theme, useTheme } from '~/utils/theme';
import { CloseButton } from './IconButton';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ToastTone = 'tint' | 'success' | 'warning' | 'danger' | 'neutral';

const toneColors = (theme: Theme, tone: ToastTone) => {
  switch (tone) {
    case 'tint':
      return { strong: theme.tint, soft: theme.tintSoft };
    case 'success':
      return { strong: theme.success, soft: theme.fill };
    case 'warning':
      return { strong: theme.warning, soft: theme.warningSoft };
    case 'danger':
      return { strong: theme.danger, soft: theme.dangerSoft };
    case 'neutral':
      return { strong: theme.secondaryLabel, soft: theme.fill };
  }
};

export const useAutoHide = (key: string | number | null, durationMs: number, hide: () => void) => {
  useEffect(() => {
    if (key === null) return;
    const timer = setTimeout(hide, durationMs);
    return () => clearTimeout(timer);
  }, [key, durationMs, hide]);
};

const ToastBadge = ({
  icon: Icon,
  tone,
  filled,
}: {
  icon: LucideIcon;
  tone: ToastTone;
  filled: boolean;
}) => {
  const theme = useTheme();
  const colors = toneColors(theme, tone);
  return (
    <View
      className="size-8 items-center justify-center rounded-full"
      style={{ backgroundColor: filled ? colors.strong : colors.soft }}
    >
      <Icon size={17} color={filled ? '#FFFFFF' : colors.strong} strokeWidth={filled ? 3 : 2.2} />
    </View>
  );
};

const ToastProgress = ({ durationMs, testID }: { durationMs: number; testID?: string }) => {
  const theme = useTheme();
  const remaining = useSharedValue(1);

  useEffect(() => {
    remaining.value = 1;
    remaining.value = withTiming(0, { duration: durationMs, easing: Easing.linear });
  }, [durationMs, remaining]);

  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: remaining.value }] }));
  return (
    <Reanimated.View
      testID={testID}
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 22,
          right: 22,
          bottom: 4,
          height: 2.5,
          borderRadius: 1.25,
          backgroundColor: theme.tint,
          transformOrigin: 'left',
        },
        barStyle,
      ]}
    />
  );
};

export type ToastProps = {
  testID: string;
  bottom: number;
  title: string;
  detail?: string;
  icon?: { icon: LucideIcon; tone: ToastTone; filled?: boolean };
  action?: { label: string; onPress: () => void; testID?: string };
  dismiss?: { onPress: () => void; accessibilityLabel: string; testID?: string };
  open?: { onPress: () => void; accessibilityHint: string; testID?: string };
  progress?: { durationMs: number; testID?: string };
  animateLayout?: boolean;
};

export const Toast = ({
  testID,
  bottom,
  title,
  detail,
  icon,
  action,
  dismiss,
  open,
  progress,
  animateLayout = false,
}: ToastProps) => {
  const theme = useTheme();
  const twoLine = detail !== undefined;
  const hasTrailing = action !== undefined || dismiss !== undefined;
  const shape = twoLine
    ? 'rounded-[20px] py-3 pl-3.5 pr-3'
    : `min-h-[52px] rounded-full py-2 ${icon ? 'pl-2.5' : 'pl-5'} ${hasTrailing ? 'pr-2' : 'pr-5'}`;

  const text = (
    <>
      <Text
        variant="subheadline"
        emphasized={twoLine || icon !== undefined}
        numberOfLines={twoLine ? undefined : 1}
        color={theme.toastLabel}
      >
        {title}
      </Text>
      {twoLine && (
        <Text variant="footnote" tone="secondary">
          {detail}
        </Text>
      )}
    </>
  );

  return (
    <Reanimated.View
      entering={FadeInDown.duration(250)}
      exiting={FadeOutDown.duration(200)}
      layout={animateLayout ? LinearTransition.duration(250) : undefined}
      accessibilityLiveRegion="polite"
      pointerEvents={hasTrailing || open ? 'box-none' : 'none'}
      style={{ position: 'absolute', left: 16, right: 16, bottom }}
    >
      <View
        testID={testID}
        className={`flex-row items-center gap-x-3 ${shape}`}
        style={{
          backgroundColor: theme.toast,
          borderWidth: 0.5,
          borderColor: theme.toastBorder,
          borderCurve: 'continuous',
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
        }}
      >
        {progress && <ToastProgress durationMs={progress.durationMs} testID={progress.testID} />}
        {icon && <ToastBadge icon={icon.icon} tone={icon.tone} filled={icon.filled ?? false} />}
        {open ? (
          <Pressable
            testID={open.testID}
            accessibilityRole="button"
            accessibilityHint={open.accessibilityHint}
            onPress={open.onPress}
            className="flex-1"
          >
            {text}
          </Pressable>
        ) : (
          <View className="flex-1">{text}</View>
        )}
        {action && (
          <PressableScale
            testID={action.testID}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={action.onPress}
            className="h-9 justify-center rounded-full px-4"
            style={{ backgroundColor: theme.tint }}
          >
            <Text variant="subheadline" emphasized tone="onTint">
              {action.label}
            </Text>
          </PressableScale>
        )}
        {dismiss && (
          <CloseButton
            testID={dismiss.testID}
            accessibilityLabel={dismiss.accessibilityLabel}
            size="sm"
            onPress={dismiss.onPress}
          />
        )}
      </View>
    </Reanimated.View>
  );
};
