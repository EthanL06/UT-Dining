import { Info, Share, Timer } from 'lucide-react-native';
import React, { type Ref } from 'react';
import { Pressable, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import { CrowdChip } from '~/components/crowd/CrowdChip';
import { HallEvents } from '~/components/events/HallEvents';
import FilterBar from '~/components/FilterBar';
import { HEADER_EDGE_NUDGE, HeaderGlassButton, headerGlassItem } from '~/components/ui/HeaderGlass';
import { SearchField } from '~/components/ui/SearchField';
import { SectionBoundary } from '~/components/ui/SectionBoundary';
import { Text, type TextInputHandle } from '~/components/ui/Text';
import { useClosingActivity } from '~/hooks/useClosingActivity';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { useLocationDetails } from '~/hooks/useLocationDetails';
import { useLocationIdsWithMenus } from '~/hooks/useLocationIdsWithMenus';
import { useNow } from '~/hooks/useNow';
import { getTodayInCentralTime } from '~/utils/date';
import { isLocationOpenNow } from '~/utils/locationStatus';
import { useMealTimes } from '~/utils/locations';
import { placeShareContent, type ShareContent } from '~/utils/shareContent';
import { useTheme } from '~/utils/theme';
import { getLocationStatusText } from '~/utils/time';
import WeekStrip from './WeekStrip';

interface LocationHeaderProps {
  location: string;
  selectedMenu: string | null;
  setSelectedMenu: (menu: string) => void;
  filters: { title: string; id: string }[];
  selectedDate: string;
  onDateChange: (date: string) => void;
  searching: boolean;
  searchInputRef: Ref<TextInputHandle>;
  query: string;
  onQueryChange: (query: string) => void;
  onSearchFocus: () => void;
  onSearchCancel: () => void;
}

const DoneButton = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    testID="select-done-button"
    accessibilityRole="button"
    onPress={onPress}
    hitSlop={8}
    className="px-1.5"
  >
    <Text variant="callout" emphasized tone="tint">
      Done
    </Text>
  </Pressable>
);

export const useLocationHeaderItems = ({
  location,
  selecting,
  onDoneSelecting,
  menuShare,
}: {
  location: string;
  selecting: boolean;
  onDoneSelecting: () => void;
  menuShare: ShareContent | null;
}) => {
  const theme = useTheme();
  const { locationData } = useLocationDetails(location);
  const now = useNow();
  const closing = useClosingActivity(location, locationData, now);
  const sharingOn = useFeatureEnabled('sharing');

  return () => {
    if (selecting) {
      return [{ type: 'custom' as const, element: <DoneButton onPress={onDoneSelecting} /> }];
    }
    return [
      headerGlassItem(
        <View
          className="flex-row gap-x-2"
          style={{ transform: [{ translateX: HEADER_EDGE_NUDGE }] }}
        >
          {closing.button !== 'hidden' && (
            <HeaderGlassButton
              testID="location-countdown-button"
              accessibilityLabel={closing.button === 'stop' ? 'Stop Tracking' : 'Track Until Close'}
              tintColor={closing.button === 'stop' ? theme.tint : undefined}
              onPress={closing.toggle}
            >
              <Timer size={20} color={closing.button === 'stop' ? '#FFFFFF' : theme.label} />
            </HeaderGlassButton>
          )}
          {sharingOn && (
            <HeaderGlassButton
              testID="location-share-button"
              accessibilityLabel="Share"
              onPress={() => {
                const content =
                  menuShare ?? (locationData ? placeShareContent(locationData, new Date()) : null);
                if (!content) return;
                void SheetManager.show('share', { payload: { content } });
              }}
            >
              <Share size={19} color={theme.label} />
            </HeaderGlassButton>
          )}
          <HeaderGlassButton
            testID="location-info-button"
            accessibilityLabel="Hours and info"
            onPress={() => {
              if (!locationData) return;
              void SheetManager.show('location-about', { payload: { location: locationData } });
            }}
          >
            <Info size={20} color={theme.label} />
          </HeaderGlassButton>
        </View>,
      ),
    ];
  };
};

const LocationHeader = React.memo(
  ({
    location,
    selectedMenu,
    setSelectedMenu,
    filters,
    selectedDate,
    onDateChange,
    searching,
    searchInputRef,
    query,
    onQueryChange,
    onSearchFocus,
    onSearchCancel,
  }: LocationHeaderProps) => {
    const theme = useTheme();
    const { locationData } = useLocationDetails(location);
    const mealTimes = useMealTimes(location);

    const now = useNow();
    const withMenus = useLocationIdsWithMenus(getTodayInCentralTime());
    const isOpen = locationData ? isLocationOpenNow(locationData, withMenus, now) : false;
    const status = locationData ? getLocationStatusText(locationData, isOpen, now) : '';

    const searchField = (
      <SearchField
        testID="menu-search-input"
        cancelTestID="menu-search-cancel"
        inputRef={searchInputRef}
        query={query}
        onQueryChange={onQueryChange}
        placeholder="Search this menu"
        showCancel={searching}
        onFocus={onSearchFocus}
        onCancel={onSearchCancel}
      />
    );

    if (searching) return <View className="mx-4 mt-1 mb-3">{searchField}</View>;

    return (
      <View className="mx-4 mt-1 mb-3 gap-y-4">
        {searchField}
        <View className="gap-y-4">
          {(status !== '' || locationData?.force_close) && (
            <View className="mx-1 gap-y-3">
              {status !== '' && (
                <View className="min-h-[32px] flex-row items-center gap-x-2">
                  <Text variant="subheadline" tone="secondary" className="flex-1">
                    <Text
                      variant="subheadline"
                      emphasized
                      color={isOpen ? theme.tint : theme.secondaryLabel}
                    >
                      {isOpen ? 'Open' : status}
                    </Text>
                    {isOpen ? status.replace(/^Open/, '') : ''}
                    {locationData?.type ? ` · ${locationData.type}` : ''}
                  </Text>
                  <CrowdChip
                    location={location}
                    locationId={locationData?.id ?? null}
                    isOpen={isOpen}
                  />
                </View>
              )}
              {locationData?.force_close && (
                <View className="rounded-2xl bg-red-600 px-4 py-2.5">
                  <Text variant="subheadline" emphasized tone="onTint" className="text-center">
                    Temporarily closed
                  </Text>
                </View>
              )}
            </View>
          )}

          <SectionBoundary name="hall-events">
            <HallEvents locationId={locationData?.id ?? null} date={selectedDate} />
          </SectionBoundary>

          <WeekStrip
            locationId={locationData?.id ?? null}
            selectedDate={selectedDate}
            onDateChange={onDateChange}
          />
        </View>

        {filters && filters.length >= 1 && (
          <FilterBar
            selectedItem={selectedMenu as string}
            setSelectedItem={setSelectedMenu}
            useTimeOfDayDefault={filters.length > 1}
            items={filters}
            mealTimes={mealTimes || undefined}
            showFilterButton
          />
        )}
      </View>
    );
  },
);

export default LocationHeader;
