import { Navigation } from 'lucide-react-native';
import { ScrollView } from 'react-native';
import { type Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { FilterType } from '~/components/FilterBar';
import { Chip } from '~/components/ui/Chip';
import { Divider } from '~/components/ui/Separator';
import type { HomeSort } from '~/utils/homeList';
import { useTheme } from '~/utils/theme';

export const HomeChips = ({
  gesture,
  filters,
  selectedFilter,
  onSelectFilter,
  sort,
  onToggleSort,
}: {
  gesture: ReturnType<typeof Gesture.Native>;
  filters: { id: FilterType; title: string }[];
  selectedFilter: FilterType;
  onSelectFilter: (filter: FilterType) => void;
  sort: HomeSort;
  onToggleSort: () => void;
}) => {
  const theme = useTheme();
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="items-center gap-x-2 px-4 pb-4"
      >
        <Chip
          testID="home-nearest-chip"
          label="Nearest"
          role="switch"
          surface="outlined"
          accessibilityLabel="Sort by Nearest"
          selected={sort === 'nearest'}
          onPress={onToggleSort}
          leading={
            <Navigation
              size={13}
              color={sort === 'nearest' ? '#FFFFFF' : theme.tint}
              fill={sort === 'nearest' ? '#FFFFFF' : theme.tint}
            />
          }
        />
        <Divider vertical thickness={1} className="h-5" />
        {filters.map((filter) => (
          <Chip
            key={filter.id}
            label={filter.title}
            role="radio"
            selected={selectedFilter === filter.id}
            onPress={() => onSelectFilter(filter.id)}
          />
        ))}
      </ScrollView>
    </GestureDetector>
  );
};
