import { type EventOccurrence, formatEventEyebrow, isEventLive } from '@ut-dining/core';
import { GroupedRow } from '~/components/ui/Grouped';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';
import { EventThumb } from './EventThumb';
import { openEvent } from './openEvent';

const PHOTO = 52;

export const EventRow = ({
  item,
  now,
  isFirst,
  testID,
}: {
  item: EventOccurrence;
  now: Date;
  isFirst: boolean;
  testID?: string;
}) => {
  const theme = useTheme();
  const live = isEventLive(item, now);
  return (
    <GroupedRow
      testID={testID}
      isFirst={isFirst}
      separatorInset={0}
      title={
        <>
          <Text variant="eyebrow" color={live ? theme.success : theme.secondaryLabel}>
            {formatEventEyebrow(item, now)}
          </Text>
          <Text variant="body" className="mt-0.5">
            {item.event.title}
          </Text>
        </>
      }
      subtitle={
        item.event.location_text ? (
          <Text variant="subheadline" tone="secondary">
            {item.event.location_text}
          </Text>
        ) : undefined
      }
      trailing={
        item.event.image_url ? (
          <EventThumb
            url={item.event.image_url}
            alt={item.event.image_alt}
            size={PHOTO}
            radius={10}
          />
        ) : undefined
      }
      onPress={() => {
        haptics.tap();
        openEvent(item.key);
      }}
    />
  );
};
