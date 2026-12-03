import { Clock, DoorOpen, MapPin } from 'lucide-react-native';
import { View } from 'react-native';
import type { PlaceData } from '~/components/PlaceDetails';
import { Text } from '~/components/ui/Text';
import type { ReportKind } from '~/utils/reportForm';
import { useTheme } from '~/utils/theme';
import {
  formatTimeFromNumber,
  getLocationStatusText,
  getTodaySchedule,
  isLocationOpen,
} from '~/utils/time';

const todayHours = (place: PlaceData, now: Date) => {
  const schedule = getTodaySchedule(place, now);
  if (!schedule || schedule.intervals.length === 0) return 'Closed today';
  return schedule.intervals
    .map(
      ({ openTime, closeTime }) =>
        `${formatTimeFromNumber(openTime)} - ${formatTimeFromNumber(closeTime)}`,
    )
    .join(', ');
};

const cardContent = (report: ReportKind, place: PlaceData, now: Date) => {
  const isOpen = isLocationOpen(place, now);
  const status = getLocationStatusText(place, isOpen, now);
  switch (report) {
    case 'hours':
      return { Icon: Clock, title: todayHours(place, now), subtitle: status };
    case 'open_closed':
      return { Icon: DoorOpen, title: isOpen ? 'Open now' : 'Closed now', subtitle: status };
    case 'place':
      return place.address
        ? { Icon: MapPin, title: place.address, subtitle: place.type ?? null }
        : null;
    case 'menu':
    case 'other':
      return null;
  }
};

export const ReportContextCard = ({
  report,
  place,
  now,
}: {
  report: ReportKind;
  place: PlaceData;
  now: Date;
}) => {
  const theme = useTheme();
  const content = cardContent(report, place, now);
  if (!content) return null;
  const { Icon, title, subtitle } = content;

  return (
    <View className="mb-5">
      <Text variant="footnote" tone="secondary" className="mx-9 mb-1.5">
        What we show now
      </Text>
      <View
        testID="report-context-card"
        className="mx-4 flex-row items-center gap-x-3.5 px-4 py-3.5"
        style={{ backgroundColor: theme.card, borderRadius: 26, borderCurve: 'continuous' }}
      >
        <View
          className="size-10 items-center justify-center"
          style={{ backgroundColor: theme.tintSoft, borderRadius: 12, borderCurve: 'continuous' }}
        >
          <Icon size={20} color={theme.tint} />
        </View>
        <View className="flex-1">
          <Text variant="headline">{title}</Text>
          {subtitle ? (
            <Text variant="subheadline" tone="secondary" className="mt-0.5">
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
};
