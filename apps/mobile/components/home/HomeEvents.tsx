import { router } from 'expo-router';
import { View } from 'react-native';
import { EventRow } from '~/components/events/EventRow';
import { GroupedRow } from '~/components/ui/Grouped';
import { useDiningEvents } from '~/hooks/useDiningEvents';
import { useNow } from '~/hooks/useNow';
import { homeEventsView } from '~/utils/eventsView';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

export const HomeEvents = () => {
  const theme = useTheme();
  const now = useNow(60_000);
  const { enabled, events } = useDiningEvents();
  const view = homeEventsView({ enabled, events, now });
  if (view.kind === 'hidden') return null;
  return (
    <View
      testID="home-events"
      className="mx-4 mb-3 overflow-hidden"
      style={{ backgroundColor: theme.card, borderRadius: 22, borderCurve: 'continuous' }}
    >
      {view.items.map((item, index) => (
        <EventRow
          key={item.key}
          testID="home-event-row"
          item={item}
          now={now}
          isFirst={index === 0}
        />
      ))}
      <GroupedRow
        testID="home-events-all"
        separatorInset={16}
        title="All Events"
        titleColor={theme.tint}
        detail={view.more > 0 ? `${view.more} more today` : undefined}
        showChevron
        onPress={() => {
          haptics.tap();
          router.push('/events');
        }}
      />
    </View>
  );
};
