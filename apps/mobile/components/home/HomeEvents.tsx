import { router } from 'expo-router';
import { EventRow } from '~/components/events/EventRow';
import { EventsCard } from '~/components/events/EventsCard';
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
    <EventsCard testID="home-events" className="mx-4 mb-3">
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
    </EventsCard>
  );
};
