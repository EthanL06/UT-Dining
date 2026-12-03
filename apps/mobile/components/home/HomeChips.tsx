import { Navigation } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { type Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { FilterType } from '~/components/FilterBar';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import type { HomeSort } from '~/utils/homeList';
import { type Theme, useTheme } from '~/utils/theme';

const TypeChip = ({
  title,
  selected,
  onPress,
  theme,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
  theme: Theme;
}) => (
  <PressableScale
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={() => {
      if (!selected) haptics.selection();
      onPress();
    }}
    className="h-[34px] justify-center rounded-full px-3.5"
    style={{ backgroundColor: selected ? theme.tint : theme.fill }}
  >
    <Text variant="subheadline" emphasized tone={selected ? 'onTint' : 'primary'}>
      {title}
    </Text>
  </PressableScale>
);

const NearestChip = ({
  active,
  onPress,
  theme,
}: {
  active: boolean;
  onPress: () => void;
  theme: Theme;
}) => (
  <PressableScale
    testID="home-nearest-chip"
    accessibilityRole="switch"
    accessibilityLabel="Sort by Nearest"
    accessibilityState={{ checked: active }}
    onPress={() => {
      haptics.selection();
      onPress();
    }}
    className="h-[34px] flex-row items-center gap-x-1.5 rounded-full px-3.5"
    style={{
      backgroundColor: active ? theme.tint : theme.card,
      borderWidth: active ? 0 : 1,
      borderColor: theme.separator,
    }}
  >
    <Navigation
      size={13}
      color={active ? '#FFFFFF' : theme.tint}
      fill={active ? '#FFFFFF' : theme.tint}
    />
    <Text variant="subheadline" emphasized color={active ? '#FFFFFF' : theme.tint}>
      Nearest
    </Text>
  </PressableScale>
);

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
        <NearestChip active={sort === 'nearest'} onPress={onToggleSort} theme={theme} />
        <View className="h-5 w-px" style={{ backgroundColor: theme.separator }} />
        {filters.map((filter) => (
          <TypeChip
            key={filter.id}
            title={filter.title}
            selected={selectedFilter === filter.id}
            onPress={() => onSelectFilter(filter.id)}
            theme={theme}
          />
        ))}
      </ScrollView>
    </GestureDetector>
  );
};
