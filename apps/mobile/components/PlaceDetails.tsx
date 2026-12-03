import { Flag, MapPin } from 'lucide-react-native';
import { Linking, Platform, View } from 'react-native';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { PAYMENT_INFO_ICONS } from '~/data/PaymentInfo';
import type { useLocationDetails } from '~/hooks/useLocationDetails';
import { directionsUrl } from '~/utils/directions';
import { log } from '~/utils/log';
import { useTheme } from '~/utils/theme';
import { generateSchedule } from '~/utils/time';

export type PlaceData = NonNullable<ReturnType<typeof useLocationDetails>['locationData']>;

export const openPlaceDirections = (place: PlaceData) => {
  const url = directionsUrl(
    {
      link: Platform.OS === 'ios' ? place.apple_maps_link : place.google_maps_link,
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.address,
    },
    Platform.OS === 'ios' ? 'ios' : 'android',
  );
  if (url) Linking.openURL(url).catch((error) => log.warn('Could not open directions', { error }));
};

const PlaceDetails = ({ place, onReport }: { place: PlaceData; onReport?: () => void }) => {
  const theme = useTheme();
  const schedule = generateSchedule(place, false);
  const paymentMethods = Array.isArray(place.methods_of_payment)
    ? (place.methods_of_payment as string[])
    : [];

  return (
    <>
      {place.description !== '' && (
        <GroupedSection header="About">
          <View className="px-4 py-3">
            <Text variant="subheadline" paragraph>
              {place.description}
            </Text>
          </View>
        </GroupedSection>
      )}

      {schedule.length > 0 && (
        <GroupedSection header="Hours">
          {schedule.map((entry, index) => (
            <GroupedRow
              key={`${entry.dayRange}-${entry.time}`}
              isFirst={index === 0}
              title={entry.dayRange}
              trailing={
                <View className="items-end gap-1">
                  {entry.time.split(/, |\n/).map((range) => (
                    <Text key={range} variant="subheadline" tone="secondary" className="text-right">
                      {range}
                    </Text>
                  ))}
                </View>
              }
            />
          ))}
        </GroupedSection>
      )}

      {paymentMethods.length > 0 && (
        <GroupedSection header="Payment">
          {paymentMethods.map((method, index) => (
            <GroupedRow
              key={method}
              isFirst={index === 0}
              separatorInset={56}
              leading={
                method in PAYMENT_INFO_ICONS ? (
                  <Image
                    source={PAYMENT_INFO_ICONS[method as keyof typeof PAYMENT_INFO_ICONS]}
                    className="size-7"
                    contentFit="contain"
                  />
                ) : undefined
              }
              title={method}
            />
          ))}
        </GroupedSection>
      )}

      {!!place.address && (
        <GroupedSection header="Address">
          <GroupedRow
            isFirst
            separatorInset={56}
            leading={<MapPin size={20} color={theme.tint} />}
            title={place.address}
            showChevron
            onPress={() => openPlaceDirections(place)}
          />
        </GroupedSection>
      )}

      {onReport && (
        <GroupedSection
          footer={
            place.has_menus
              ? "Hours, menu or address don't match what you see? Tell us and we'll fix it."
              : "Hours or address don't match what you see? Tell us and we'll fix it."
          }
        >
          <GroupedRow
            isFirst
            testID="report-wrong-info-row"
            separatorInset={58}
            leading={<IconSquare Icon={Flag} color={theme.tint} />}
            title="Report Wrong Info"
            showChevron
            onPress={onReport}
          />
        </GroupedSection>
      )}
    </>
  );
};

export default PlaceDetails;
