import { SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import { Chip } from '~/components/ui/Chip';
import { IconButton } from '~/components/ui/IconButton';
import { SegmentedControl } from '~/components/ui/SegmentedControl';

export type FilterType = 'all' | string;

import { useFiltersStore } from '~/store/useFiltersStore';
import { activeFilterCount } from '~/utils/filter';
import { haptics } from '~/utils/haptics';
import type { MealTimes } from '~/utils/locations';
import { useTheme } from '~/utils/theme';
import { timeOfDay } from '~/utils/time';

type FilterBarProps = {
  selectedItem: string;
  setSelectedItem: (item: FilterType) => void;
  items: { id: string; title: string }[];
  mealTimes?: MealTimes;
  showFilterButton?: boolean;
  useTimeOfDayDefault?: boolean;
};

const MEAL_ORDER = {
  Breakfast: 1,
  Lunch: 2,
  Dinner: 3,
};

const FilterBar = ({
  selectedItem,
  setSelectedItem,
  items: filterItems,
  mealTimes,
  showFilterButton = false,
  useTimeOfDayDefault = false,
}: FilterBarProps) => {
  const sortedItems = useMemo(() => {
    return [...filterItems].sort((a, b) => {
      const orderA = MEAL_ORDER[a.title as keyof typeof MEAL_ORDER] || 999;
      const orderB = MEAL_ORDER[b.title as keyof typeof MEAL_ORDER] || 999;
      return orderA - orderB;
    });
  }, [filterItems]);

  useEffect(() => {
    if (filterItems.length === 1 && !selectedItem) {
      setSelectedItem(filterItems[0].id as FilterType);
      return;
    }

    if (useTimeOfDayDefault && !selectedItem) {
      const tod = mealTimes ? timeOfDay(new Date(), mealTimes) : timeOfDay(new Date());
      let defaultFilter = '';

      if (tod === 'morning') defaultFilter = 'Breakfast';
      else if (tod === 'afternoon') defaultFilter = 'Lunch';
      else if (tod === 'evening') defaultFilter = 'Dinner';

      const matchingItem = filterItems.find((item) => item.title === defaultFilter);

      if (matchingItem) {
        setSelectedItem(matchingItem.id as FilterType);
      } else {
        setSelectedItem(filterItems[0]?.id as FilterType);
      }
    }
  }, [filterItems, selectedItem, useTimeOfDayDefault, setSelectedItem, mealTimes]);

  const onPressItem = (id: FilterType) => {
    if (id === selectedItem) return;
    setSelectedItem(id as FilterType);
    haptics.selection();
  };

  const segmented = sortedItems.length > 1 && sortedItems.length <= 4;

  return (
    <View className="flex-row items-center gap-x-2">
      {segmented ? (
        <SegmentedControl
          testID="menu-meal-picker"
          items={sortedItems}
          selectedId={selectedItem}
          onSelect={onPressItem}
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-1"
          contentContainerClassName="gap-x-2"
        >
          {sortedItems.map((item) => {
            const isSelected = selectedItem === item.id;
            return (
              <Chip
                key={item.id}
                label={item.title}
                role="radio"
                selected={isSelected}
                onPress={() => setSelectedItem(item.id as FilterType)}
              />
            );
          })}
        </ScrollView>
      )}

      {showFilterButton && <FilterButton />}
    </View>
  );
};

const FilterButton = () => {
  const filters = useFiltersStore((state) => state.filters);
  const sort = useFiltersStore((state) => state.sort);
  const theme = useTheme();

  const hasFilters = activeFilterCount(filters, sort) > 0;

  return (
    <IconButton
      icon={SlidersHorizontal}
      testID="menu-filters-button"
      accessibilityLabel={hasFilters ? 'Filters, on' : 'Filters'}
      size="md"
      surface="glass"
      iconSize={17}
      iconColor={hasFilters ? '#FFFFFF' : theme.label}
      fallbackColor={hasFilters ? theme.tint : theme.fill}
      tintColor={hasFilters ? theme.tint : undefined}
      hitSlop={0}
      onPress={() => void SheetManager.show('filters')}
    />
  );
};
export default FilterBar;
