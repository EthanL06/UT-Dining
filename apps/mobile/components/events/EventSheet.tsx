import {
  crowdLevelLabel,
  type EventOccurrence,
  eventDayLabel,
  formatEventStatus,
  formatEventTimes,
  toCentralTime,
} from '@ut-dining/core';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CalendarDays, Share } from 'lucide-react-native';
import { Linking, View } from 'react-native';
import { SheetManager, SheetProvider } from 'react-native-actions-sheet';
import { CrowdBars } from '~/components/crowd/CrowdBars';
import { SheetHeader } from '~/components/sheets/SheetParts';
import { Button } from '~/components/ui/Button';
import { Chip } from '~/components/ui/Chip';
import { EmptyState } from '~/components/ui/EmptyState';
import { GroupedRow, GroupedSection } from '~/components/ui/Grouped';
import { CloseButton, IconButton } from '~/components/ui/IconButton';
import { Image } from '~/components/ui/Image';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useCrowdNow } from '~/hooks/useCrowd';
import { useDiningEvents } from '~/hooks/useDiningEvents';
import { type EventPlace, useEventPlaces } from '~/hooks/useEventPlaces';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { useNow } from '~/hooks/useNow';
import { useSettingsStore } from '~/store/useSettingsStore';
import { findCrowdRow, homeCrowdLevel } from '~/utils/crowdView';
import { eventSheetView } from '~/utils/eventsView';
import { haptics } from '~/utils/haptics';
import { useLocationName } from '~/utils/locations';
import { log } from '~/utils/log';
import { eventShareContent } from '~/utils/shareContent';
import { useTheme } from '~/utils/theme';

const PHOTO_HEIGHT = 210;

const close = () => router.back();

const openPlace = (place: EventPlace) => {
  haptics.tap();
  router.dismiss();
  router.push({
    pathname: place.hasMenus ? '/location/[location]' : '/location_generic/[location]',
    params: { location: place.name },
  });
};

const PlaceRow = ({
  place,
  isFirst,
  isToday,
}: {
  place: EventPlace;
  isFirst: boolean;
  isToday: boolean;
}) => {
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const name = useLocationName(place.name, useColloquialNames);
  const { enabled, crowd: snapshot } = useCrowdNow();
  const crowd =
    snapshot.status === 'success'
      ? homeCrowdLevel(
          enabled,
          isToday,
          findCrowdRow(snapshot.data.rows, place.id),
          snapshot.data.settings,
        )
      : null;
  return (
    <GroupedRow
      testID="event-place-row"
      isFirst={isFirst}
      title={name}
      subtitle={place.hasMenus ? 'See Menu' : 'See Hours'}
      trailing={
        crowd !== null && (
          <Chip
            label={crowdLevelLabel(crowd)}
            size="xs"
            surface="tinted"
            leading={<CrowdBars level={crowd} />}
          />
        )
      }
      showChevron
      onPress={() => openPlace(place)}
    />
  );
};

const Photo = ({ item }: { item: EventOccurrence }) => {
  const theme = useTheme();
  if (!item.event.image_url) return <View className="h-4" />;
  return (
    <Image
      source={{ uri: item.event.image_url }}
      accessibilityLabel={item.event.image_alt ?? undefined}
      contentFit="cover"
      transition={150}
      style={{ width: '100%', height: PHOTO_HEIGHT, backgroundColor: theme.fill }}
    />
  );
};

const addToCalendar = (url: string) => {
  haptics.tap();
  Linking.openURL(url).catch((error) => log.warn('Could not open the calendar file', { error }));
};

const moreDetails = (url: string) => {
  WebBrowser.openBrowserAsync(url).catch((error) =>
    log.warn('Could not open the event page', { error }),
  );
};

const Ready = ({ item, now }: { item: EventOccurrence; now: Date }) => {
  const theme = useTheme();
  const sharingOn = useFeatureEnabled('sharing');
  const places = useEventPlaces();
  const matched = item.event.location_ids.flatMap((id) =>
    places.filter((place) => place.id === id),
  );
  const today = toCentralTime(now).date;
  const when = `${eventDayLabel(item.date, today)} · ${formatEventStatus(item, now)}`;
  const hasPhoto = item.event.image_url !== null;
  return (
    <View style={{ backgroundColor: theme.sheet }}>
      <Photo item={item} />
      <View className="absolute top-4 right-4 flex-row gap-x-2">
        {sharingOn && (
          <IconButton
            icon={Share}
            testID="event-share-button"
            accessibilityLabel="Share"
            size="lg"
            surface="glass"
            overImage={hasPhoto}
            iconSize={19}
            onPress={() => {
              void SheetManager.show('share', {
                context: 'event',
                payload: {
                  content: eventShareContent({
                    key: item.key,
                    title: item.event.title,
                    day: eventDayLabel(item.date, today),
                    times: formatEventTimes(item.times),
                    place:
                      matched.map((place) => place.name).join(', ') || item.event.location_text,
                  }),
                },
              });
            }}
          />
        )}
        <CloseButton
          testID="event-close"
          size="lg"
          surface="glass"
          overImage={hasPhoto}
          onPress={close}
        />
      </View>
      <View className="gap-y-1 px-5 pt-[18px] pb-3.5" style={{ paddingRight: hasPhoto ? 20 : 124 }}>
        <Text variant="title1" accessibilityRole="header" testID="event-title">
          {item.event.title}
        </Text>
        <Text variant="callout" tone="secondary" testID="event-when">
          {when}
        </Text>
      </View>
      {matched.length > 0 ? (
        <GroupedSection surface="sheet" header="Where">
          {matched.map((place, index) => (
            <PlaceRow
              key={place.id}
              place={place}
              isFirst={index === 0}
              isToday={item.date === today}
            />
          ))}
        </GroupedSection>
      ) : (
        item.event.location_text && (
          <GroupedSection surface="sheet" header="Where">
            <GroupedRow isFirst title={item.event.location_text} />
          </GroupedSection>
        )
      )}
      {item.event.description && (
        <Text variant="callout" paragraph tone="secondary" className="mx-5 mb-3.5">
          {item.event.description}
        </Text>
      )}
      <View className="gap-y-1 px-4 pb-6">
        {item.event.calendar_url && (
          <Button
            testID="event-add-to-calendar"
            label="Add to Calendar"
            size="xl"
            fullWidth
            onPress={() => addToCalendar(item.event.calendar_url ?? '')}
          />
        )}
        <Button
          testID="event-more-details"
          label="View on UT Housing and Dining"
          variant="plain"
          size="md"
          emphasized={false}
          fullWidth
          onPress={() => moreDetails(item.event.source_url)}
        />
      </View>
    </View>
  );
};

const Loading = () => {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.sheet }}>
      <SkeletonPulse testID="event-loading" label="Loading event">
        <SkeletonBar width="100%" height={PHOTO_HEIGHT} radius={0} />
        <View className="gap-y-2 px-5 pt-4 pb-6">
          <SkeletonBar width="70%" height={24} radius={8} />
          <SkeletonBar width="45%" height={14} />
        </View>
      </SkeletonPulse>
    </View>
  );
};

export const EventSheet = ({ eventKey }: { eventKey: string }) => (
  <SheetProvider context="event">
    <EventSheetContent eventKey={eventKey} />
  </SheetProvider>
);

const EventSheetContent = ({ eventKey }: { eventKey: string }) => {
  const theme = useTheme();
  const now = useNow(60_000);
  const { events } = useDiningEvents();
  const view = eventSheetView(events, eventKey, now);
  switch (view.kind) {
    case 'loading':
      return <Loading />;
    case 'missing':
      return (
        <View style={{ backgroundColor: theme.sheet }} className="pb-8">
          <View className="pt-5">
            <SheetHeader
              title="Events"
              align="leading"
              dismiss={{ kind: 'close', testID: 'event-close', onPress: close }}
            />
          </View>
          <EmptyState
            placement="sheet"
            icon={CalendarDays}
            title="This Event Is Over"
            body="See what's coming up next."
            action={{
              label: 'All Events',
              onPress: () => {
                router.dismiss();
                router.push('/events');
              },
            }}
          />
        </View>
      );
    case 'ready':
      return <Ready item={view.item} now={now} />;
  }
};
