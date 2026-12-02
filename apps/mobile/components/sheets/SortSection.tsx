import { Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { NativeSegmentedControl } from '~/components/NativeSegmentedControl';
import { useFiltersStore } from '~/store/useFiltersStore';
import { haptics } from '~/utils/haptics';
import {
  canSortPerCalorie,
  directionLabels,
  SORT_BY_OPTIONS,
  type SortDirection,
} from '~/utils/menuSort';
import { useTheme } from '~/utils/theme';
import { Chip, SectionTitle } from './FilterChip';

export const SortSection = () => {
  const theme = useTheme();
  const sort = useFiltersStore((state) => state.sort);
  const setSortBy = useFiltersStore((state) => state.setSortBy);
  const setSortDirection = useFiltersStore((state) => state.setSortDirection);
  const togglePerCalorie = useFiltersStore((state) => state.togglePerCalorie);
  const toggleFavoritesFirst = useFiltersStore((state) => state.toggleFavoritesFirst);
  const labels = directionLabels(sort.by);
  const directions: { id: SortDirection; title: string }[] =
    sort.by === 'name'
      ? [
          { id: 'asc', title: labels.asc },
          { id: 'desc', title: labels.desc },
        ]
      : [
          { id: 'desc', title: labels.desc },
          { id: 'asc', title: labels.asc },
        ];

  return (
    <View>
      <SectionTitle title="Sort by" />
      <View className="flex-row flex-wrap gap-2">
        {SORT_BY_OPTIONS.map((option) => (
          <Chip
            key={option.id}
            testID={`filter-sort-${option.id}`}
            label={option.label}
            isOn={sort.by === option.id}
            selectOnly
            onPress={() => setSortBy(option.id)}
          />
        ))}
      </View>
      {sort.by !== 'menu' && (
        <View testID="filter-sort-direction" className="mt-3 h-9 flex-row">
          <NativeSegmentedControl
            items={directions}
            selectedId={sort.direction}
            onSelect={(id) => {
              haptics.selection();
              setSortDirection(id as SortDirection);
            }}
          />
        </View>
      )}
      <View className="mt-3 flex-row flex-wrap gap-2">
        {canSortPerCalorie(sort.by) && (
          <Chip
            testID="filter-sort-per-calorie"
            label="Per Calorie"
            isOn={sort.perCalorie}
            onPress={togglePerCalorie}
          />
        )}
        <Chip
          testID="filter-sort-favorites-first"
          label="Favorites on Top"
          isOn={sort.favoritesFirst}
          onPress={toggleFavoritesFirst}
          icon={
            <View className="size-7 items-center justify-center">
              <Heart
                size={16}
                color={sort.favoritesFirst ? '#FFFFFF' : theme.tint}
                fill={sort.favoritesFirst ? '#FFFFFF' : 'transparent'}
              />
            </View>
          }
        />
      </View>
    </View>
  );
};
