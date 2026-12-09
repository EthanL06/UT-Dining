import { type EventOccurrence, formatEventStatus } from '@ut-dining/core';
import { GroupedRow } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { EventThumb } from './EventThumb';
import { openEvent } from './openEvent';

export const EventRow = ({
  item,
  now,
  isFirst,
  thumb = 44,
  showPlace = true,
  testID,
}: {
  item: EventOccurrence;
  now: Date;
  isFirst: boolean;
  thumb?: number;
  showPlace?: boolean;
  testID?: string;
}) => {
  const place = showPlace ? item.event.location_text : null;
  return (
    <GroupedRow
      testID={testID}
      isFirst={isFirst}
      separatorInset={16 + thumb + 12}
      leading={
        <EventThumb
          url={item.event.image_url}
          alt={item.event.image_alt}
          size={thumb}
          radius={thumb >= 56 ? 14 : 12}
        />
      }
      title={
        <Text variant="headline" numberOfLines={2}>
          {item.event.title}
        </Text>
      }
      subtitle={
        <Text variant="subheadline" tone="secondary" numberOfLines={2} className="mt-0.5">
          {[formatEventStatus(item, now), place].filter(Boolean).join(' · ')}
        </Text>
      }
      showChevron
      onPress={() => {
        haptics.tap();
        openEvent(item.key);
      }}
    />
  );
};
