import type { EventOccurrence } from '@ut-dining/core';
import { ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';
import { EventThumb } from './EventThumb';
import { openEvent } from './openEvent';

export const EventCard = ({
  item,
  detail,
  radius,
  testID,
}: {
  item: EventOccurrence;
  detail: string;
  radius: number;
  testID: string;
}) => {
  const theme = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${item.event.title}, ${detail}`}
      onPress={() => {
        haptics.tap();
        openEvent(item.key);
      }}
      className="min-h-[58px] flex-row items-center gap-x-3 py-2 pr-3.5 pl-2"
      style={{ backgroundColor: theme.card, borderRadius: radius, borderCurve: 'continuous' }}
    >
      <EventThumb url={item.event.image_url} alt={item.event.image_alt} size={44} radius={14} />
      <View className="flex-1">
        <Text variant="callout" emphasized numberOfLines={1}>
          {item.event.title}
        </Text>
        <Text variant="subheadline" tone="secondary" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <ChevronRight size={17} color={theme.tertiaryLabel} />
    </PressableScale>
  );
};
