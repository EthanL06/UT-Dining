import { Check, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { GlassSurface, useLiquidGlass } from '~/components/ui/Glass';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useReportToastStore } from '~/store/useReportToastStore';
import { useTheme } from '~/utils/theme';

const VISIBLE_MS = 3500;
const SUCCESS_GREEN = '#248A3D';

export const ReportSentToast = ({ bottom }: { bottom: number }) => {
  const theme = useTheme();
  const hasGlass = useLiquidGlass();
  const shownAt = useReportToastStore((state) => state.shownAt);
  const hide = useReportToastStore((state) => state.hide);

  useEffect(() => {
    if (shownAt === null) return;
    const timer = setTimeout(hide, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [shownAt, hide]);

  if (shownAt === null) return null;

  return (
    <Reanimated.View
      key={shownAt}
      entering={FadeInDown.duration(250)}
      exiting={FadeOutDown.duration(200)}
      accessibilityLiveRegion="polite"
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 16, right: 16, bottom }}
    >
      <View
        testID="report-sent-toast"
        className="min-h-[52px] flex-row items-center gap-x-3 rounded-full py-2 pr-2 pl-2.5"
        style={{
          borderCurve: 'continuous',
          shadowColor: '#000',
          shadowOpacity: hasGlass ? 0.12 : 0.2,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
        }}
      >
        <GlassSurface
          fallbackColor={theme.toast}
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: 26,
              borderWidth: hasGlass ? 0 : 0.5,
              borderColor: theme.toastBorder,
            },
          ]}
        />
        <View
          className="size-8 items-center justify-center rounded-full"
          style={{ backgroundColor: SUCCESS_GREEN }}
        >
          <Check size={17} color="#FFFFFF" strokeWidth={3} />
        </View>
        <Text variant="subheadline" emphasized className="flex-1" color={theme.toastLabel}>
          Thanks, we'll check it.
        </Text>
        <PressableScale
          testID="report-sent-toast-hide"
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={hide}
          hitSlop={8}
          className="size-8 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.fill }}
        >
          <X size={13} color={theme.secondaryLabel} strokeWidth={3} />
        </PressableScale>
      </View>
    </Reanimated.View>
  );
};
