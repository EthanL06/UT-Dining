import { formatEventToday } from '@ut-dining/core';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { EventCard } from '~/components/events/EventCard';
import { Button } from '~/components/ui/Button';
import { useDiningEvents } from '~/hooks/useDiningEvents';
import { useNow } from '~/hooks/useNow';
import { homeEventsView, shortEventPlace } from '~/utils/eventsView';
import { haptics } from '~/utils/haptics';

export const HomeEvents = () => {
  const now = useNow(60_000);
  const { enabled, events } = useDiningEvents();
  const view = useMemo(() => homeEventsView({ enabled, events, now }), [enabled, events, now]);
  if (view.kind === 'hidden') return null;
  return (
    <View testID="home-events" className="mx-4 mb-3 gap-y-2">
      {view.items.map((item) => (
        <EventCard
          key={item.key}
          testID="home-event-row"
          item={item}
          radius={23}
          detail={[formatEventToday(item, now), shortEventPlace(item.event.location_text)]
            .filter(Boolean)
            .join(' · ')}
        />
      ))}
      {view.more > 0 && (
        <Button
          testID="home-events-all"
          label={`${view.more} More Today`}
          variant="plain"
          size="sm"
          onPress={() => {
            haptics.tap();
            router.push('/events');
          }}
        />
      )}
    </View>
  );
};
