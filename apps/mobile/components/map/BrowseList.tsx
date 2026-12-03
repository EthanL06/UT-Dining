import { Fragment } from 'react';
import { ScrollView, View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { emptyFiltersTitle, type PayWith } from '~/utils/mapFilters';
import { type Coordinates, type Place, walkFrom } from '~/utils/mapPlaces';
import { browseView } from '~/utils/mapSheetView';
import { useTheme } from '~/utils/theme';
import { PayWithMenu } from './PayWithMenu';
import { SHEET_CONTENT_GAP } from './PlaceCard';
import { PlaceRow, RowGroup } from './PlaceRow';
import { MAP_FILTERS, type MapFilterId } from './placeStyle';
import { SheetScrollView } from './SheetScrollView';
import { SkeletonRows } from './SkeletonRows';

const rank = (place: Place) => (place.type === 'microwave' ? 2 : place.isOpen ? 0 : 1);

export const BrowseList = ({
  places,
  isLoaded,
  filters,
  payWith,
  userCoordinates,
  onToggleFilter,
  onChangePayWith,
  onClearFilters,
  onSelectPlace,
}: {
  places: Place[];
  isLoaded: boolean;
  filters: Set<MapFilterId>;
  payWith: PayWith;
  userCoordinates: Coordinates | null;
  onToggleFilter: (id: MapFilterId) => void;
  onChangePayWith: (payWith: PayWith) => void;
  onClearFilters: () => void;
  onSelectPlace: (place: Place) => void;
}) => {
  const theme = useTheme();
  const visible = places
    .map((place) => ({ place, walk: walkFrom(userCoordinates, place) }))
    .sort((a, b) => {
      if (rank(a.place) !== rank(b.place)) return rank(a.place) - rank(b.place);
      if (a.walk !== null && b.walk !== null) return a.walk - b.walk;
      if (a.walk !== b.walk) return a.walk === null ? 1 : -1;
      return 0;
    });
  const view = browseView(isLoaded, visible.length);

  return (
    <SheetScrollView
      containerStyle={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: SHEET_CONTENT_GAP }}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="items-center gap-x-2 px-4 pb-3"
      >
        {MAP_FILTERS.map((filter) => {
          const isOn = filters.has(filter.id);
          const chip = (
            <PressableScale
              key={filter.id}
              testID={`map-filter-${filter.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isOn }}
              onPress={() => {
                haptics.selection();
                onToggleFilter(filter.id);
              }}
              className="h-[34px] justify-center rounded-full px-3.5"
              style={{ backgroundColor: isOn ? theme.tint : theme.fill }}
            >
              <Text variant="subheadline" emphasized tone={isOn ? 'onTint' : 'primary'}>
                {filter.label}
              </Text>
            </PressableScale>
          );
          return filter.id === 'open' ? (
            <Fragment key={filter.id}>
              {chip}
              <PayWithMenu payWith={payWith} onChange={onChangePayWith} />
            </Fragment>
          ) : (
            chip
          );
        })}
      </ScrollView>
      {view.kind === 'loading' ? (
        <SkeletonRows testID="map-browse-loading" />
      ) : view.kind === 'empty' ? (
        <View testID="map-browse-empty" className="mx-8 mt-4 items-center gap-y-2">
          <Text variant="headline" className="text-center">
            {emptyFiltersTitle({ chips: filters, payWith })}
          </Text>
          <PressableScale
            testID="map-filters-clear"
            accessibilityRole="button"
            onPress={onClearFilters}
            className="mt-1 h-9 justify-center rounded-full px-4"
            style={{ backgroundColor: theme.fill }}
          >
            <Text variant="subheadline" emphasized>
              Clear filters
            </Text>
          </PressableScale>
        </View>
      ) : (
        <RowGroup>
          {visible.map(({ place, walk }, index) => (
            <PlaceRow
              key={place.name}
              place={place}
              walk={walk}
              isFirst={index === 0}
              onPress={() => onSelectPlace(place)}
            />
          ))}
        </RowGroup>
      )}
    </SheetScrollView>
  );
};
