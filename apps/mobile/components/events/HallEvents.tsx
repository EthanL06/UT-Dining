import { formatEventStatus, formatEventToday, toCentralTime } from '@ut-dining/core';
import { View } from 'react-native';
import { useDiningEvents } from '~/hooks/useDiningEvents';
import { useNow } from '~/hooks/useNow';
import { hallEventsView } from '~/utils/eventsView';
import { EventCard } from './EventCard';

export const HallEvents = ({ locationId, date }: { locationId: string | null; date: string }) => {
  const now = useNow(60_000);
  const { enabled, events } = useDiningEvents();
  const view = hallEventsView({ enabled, events, locationId, date, now });
  if (view.kind === 'hidden') return null;
  const isToday = date === toCentralTime(now).date;
  return (
    <View testID="hall-events" className="gap-y-2">
      {view.items.map((item) => (
        <EventCard
          key={item.key}
          testID="hall-event-row"
          item={item}
          radius={18}
          detail={
            isToday ? formatEventToday(item, now, { showEnd: true }) : formatEventStatus(item, now)
          }
        />
      ))}
    </View>
  );
};
