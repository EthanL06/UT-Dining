import { useDiningEvents } from '~/hooks/useDiningEvents';
import { useNow } from '~/hooks/useNow';
import { hallEventsView } from '~/utils/eventsView';
import { EventRow } from './EventRow';
import { EventsCard } from './EventsCard';

export const HallEvents = ({ locationId, date }: { locationId: string | null; date: string }) => {
  const now = useNow(60_000);
  const { enabled, events } = useDiningEvents();
  const view = hallEventsView({ enabled, events, locationId, date, now });
  if (view.kind === 'hidden') return null;
  return (
    <EventsCard testID="hall-events">
      {view.items.map((item, index) => (
        <EventRow
          key={item.key}
          testID="hall-event-row"
          item={item}
          now={now}
          isFirst={index === 0}
          showPlace={false}
        />
      ))}
    </EventsCard>
  );
};
