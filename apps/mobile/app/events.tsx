import type { EventDayGroup } from '@ut-dining/core';
import { Stack } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { View } from 'react-native';
import { EdgeSwipeDismissal } from '~/components/EdgeSwipeDismissal';
import { EventRow } from '~/components/events/EventRow';
import { pushedScreenHeaderOptions } from '~/components/TabStack';
import { EmptyState } from '~/components/ui/EmptyState';
import { headerGlassBackOptions } from '~/components/ui/HeaderGlass';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useDiningEvents, useRefreshDiningEvents } from '~/hooks/useDiningEvents';
import { useNow } from '~/hooks/useNow';
import { eventsPageView } from '~/utils/eventsView';
import { useTheme } from '~/utils/theme';

const DATE_TILE = 52;
const PHOTO = 52;

const DateTile = ({ weekday, day, today }: { weekday: string; day: string; today: boolean }) => {
  const theme = useTheme();
  return (
    <View
      className="items-center pt-1.5 pb-2"
      style={{
        width: DATE_TILE,
        borderRadius: 12,
        borderCurve: 'continuous',
        backgroundColor: today ? theme.tint : theme.card,
      }}
    >
      <Text variant="eyebrow" color={today ? theme.onTint : theme.tint}>
        {weekday}
      </Text>
      <Text variant="title2" color={today ? theme.onTint : theme.label}>
        {day}
      </Text>
    </View>
  );
};

const DayCard = ({ children }: { children: React.ReactNode }) => {
  const theme = useTheme();
  return (
    <View
      className="flex-1 overflow-hidden"
      style={{ backgroundColor: theme.card, borderRadius: 14, borderCurve: 'continuous' }}
    >
      {children}
    </View>
  );
};

const DayGroup = ({ group, now }: { group: EventDayGroup; now: Date }) => (
  <View className="mb-3.5 flex-row items-start gap-x-3 px-4" accessibilityLabel={group.label}>
    <DateTile weekday={group.weekday} day={group.day} today={group.label === 'Today'} />
    <DayCard>
      {group.items.map((item, index) => (
        <EventRow key={item.key} testID="events-row" item={item} now={now} isFirst={index === 0} />
      ))}
    </DayCard>
  </View>
);

const LoadingDays = () => (
  <SkeletonPulse testID="events-loading" label="Loading events">
    {[2, 1].map((rows) => (
      <View key={rows} className="mb-3.5 flex-row items-start gap-x-3 px-4">
        <SkeletonBar width={DATE_TILE} height={52} radius={12} />
        <DayCard>
          {Array.from({ length: rows }, (_, index) => index).map((index) => (
            <View key={index} className="min-h-[76px] flex-row items-center gap-x-3 px-4 py-2.5">
              <View className="flex-1 gap-y-2">
                <SkeletonBar width="45%" height={10} />
                <SkeletonBar width="75%" height={14} />
                <SkeletonBar width="55%" height={12} />
              </View>
              <SkeletonBar width={PHOTO} height={PHOTO} radius={10} />
            </View>
          ))}
        </DayCard>
      </View>
    ))}
  </SkeletonPulse>
);

export default function EventsScreen() {
  const theme = useTheme();
  const now = useNow(60_000);
  const { events } = useDiningEvents();
  const refresh = useRefreshDiningEvents();
  const view = eventsPageView(events, now);

  return (
    <>
      <EdgeSwipeDismissal />
      <Stack.Screen
        options={{
          title: 'Events',
          ...pushedScreenHeaderOptions(theme),
          ...headerGlassBackOptions,
        }}
      />
      <OverflowScrollView
        style={{ flex: 1, backgroundColor: theme.background }}
        testID="events-screen"
        divider={false}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="pt-1 pb-8"
      >
        {(() => {
          switch (view.kind) {
            case 'loading':
              return <LoadingDays />;
            case 'error':
              return (
                <EmptyState
                  testID="events-error"
                  icon={CalendarDays}
                  title="Couldn't Load Events"
                  body="Check your connection and try again."
                  action={{ label: 'Try Again', onPress: () => void refresh() }}
                />
              );
            case 'empty':
              return (
                <EmptyState
                  testID="events-empty"
                  icon={CalendarDays}
                  title="No Events Coming Up"
                  body="UT usually posts events about a week ahead."
                />
              );
            case 'ready':
              return view.groups.map((group) => (
                <DayGroup key={group.date} group={group} now={now} />
              ));
          }
        })()}
      </OverflowScrollView>
    </>
  );
}
