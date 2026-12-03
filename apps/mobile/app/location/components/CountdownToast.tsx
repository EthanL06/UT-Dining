import { Timer, TimerOff } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Text } from '~/components/ui/Text';
import { type ClosingNotice, useClosingActivityStore } from '~/store/useClosingActivityStore';
import { useTheme } from '~/utils/theme';

const VISIBLE_MS = 3000;

const noticeCopy = (kind: ClosingNotice['kind']): string => {
  switch (kind) {
    case 'started':
      return 'Countdown is on your Lock Screen';
    case 'stopped':
      return 'Countdown stopped';
  }
};

const CountdownToast = ({ location, bottom }: { location: string; bottom: number }) => {
  const theme = useTheme();
  const notice = useClosingActivityStore((state) => state.notice);
  const clearNotice = useClosingActivityStore((state) => state.clearNotice);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => clearNotice(notice.id), VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, [notice, clearNotice]);

  if (!notice || notice.location !== location) return null;
  const Icon = notice.kind === 'started' ? Timer : TimerOff;

  return (
    <Reanimated.View
      key={notice.id}
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(200)}
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={{ position: 'absolute', left: 16, right: 16, bottom, alignItems: 'center' }}
    >
      <View
        testID="location-countdown-toast"
        className="min-h-[48px] flex-row items-center gap-x-2.5 rounded-full py-2 pr-5 pl-4"
        style={{
          backgroundColor: theme.toast,
          borderWidth: 0.5,
          borderColor: theme.toastBorder,
          borderCurve: 'continuous',
          shadowColor: '#000',
          shadowOpacity: 0.3,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
        }}
      >
        <Icon size={20} color={notice.kind === 'started' ? theme.tint : theme.secondaryLabel} />
        <Text variant="subheadline" emphasized numberOfLines={1} color={theme.toastLabel}>
          {noticeCopy(notice.kind)}
        </Text>
      </View>
    </Reanimated.View>
  );
};

export default CountdownToast;
