import { View } from 'react-native';
import { SheetManager, type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import PlaceDetails from '~/components/PlaceDetails';
import { PlaceDetailsSkeleton } from '~/components/PlaceDetailsSkeleton';
import { openReport } from '~/components/report/openReport';
import { SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useLocationDetails } from '~/hooks/useLocationDetails';
import { useSettingsStore } from '~/store/useSettingsStore';
import { useLocationName } from '~/utils/locations';
import { AppSheet, SheetHeader, SheetScroll } from './SheetParts';

const LocationAboutSheet = ({ sheetId, payload }: SheetProps<'location-about'>) => {
  const sheetRef = useSheetRef();
  const locationName = payload?.location?.name;
  const { status, locationData } = useLocationDetails(locationName || '');
  const useColloquialNames = useSettingsStore((state) => state.useColloquialNames);
  const displayName = useLocationName(locationName || '', useColloquialNames);

  return (
    <AppSheet id={sheetId}>
      <SheetHeader
        title={displayName}
        align="leading"
        dismiss={{
          kind: 'close',
          testID: 'location-about-close-button',
          onPress: () => sheetRef.current?.hide(),
        }}
      />
      <SheetScroll>
        {status === 'loading' ? (
          <SkeletonPulse
            testID="location-about-loading"
            label="Loading details"
            style={{ paddingBottom: 16 }}
          >
            <PlaceDetailsSkeleton />
          </SkeletonPulse>
        ) : !locationData ? (
          <Text variant="subheadline" tone="secondary" className="px-5 py-10 text-center">
            Unable to load details for this place.
          </Text>
        ) : (
          <View className="pb-4">
            <PlaceDetails
              place={locationData}
              onReport={() => {
                void SheetManager.hide(sheetId).then(() =>
                  openReport({ location: locationName ?? '', start: 'place' }),
                );
              }}
            />
          </View>
        )}
      </SheetScroll>
    </AppSheet>
  );
};

export default LocationAboutSheet;
