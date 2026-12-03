import { Heart } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';
import { type SheetProps, useSheetRef } from 'react-native-actions-sheet';
import Reanimated, { useReducedMotion, ZoomIn, ZoomOut } from 'react-native-reanimated';
import { MealPlanIcon } from '~/components/MealPlanIcon';
import { RollingNumber } from '~/components/motion/RollingNumber';
import { Chip } from '~/components/ui/Chip';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { ALLERGEN_EXCEPTIONS, ALLERGEN_ICONS } from '~/data/AllergenInfo';
import { useFiltersStore } from '~/store/useFiltersStore';
import { activeFilterCount } from '~/utils/filter';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';
import {
  AppSheet,
  SheetHeader,
  SheetScroll,
  SheetSectionTitle,
  SheetTextButton,
} from './SheetParts';
import { SortSection } from './SortSection';

const formatKey = (key: string) =>
  key
    .split('_')
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

const allergens = Object.entries(ALLERGEN_ICONS).filter(([key]) => !ALLERGEN_EXCEPTIONS.has(key));

const dietaryOptions = Object.entries(ALLERGEN_ICONS).filter(([key]) =>
  ALLERGEN_EXCEPTIONS.has(key),
);

const IconChip = memo(
  ({
    id,
    testID,
    iconSource,
    isOn,
    onToggle,
  }: {
    id: string;
    testID: string;
    iconSource: number;
    isOn: boolean;
    onToggle: (id: string) => void;
  }) => (
    <Chip
      testID={testID}
      label={formatKey(id)}
      selected={isOn}
      size="md"
      surface="sheet"
      leadingCircle
      leading={<Image source={iconSource} className="size-7 rounded-full" contentFit="contain" />}
      onPress={() => onToggle(id)}
    />
  ),
);

const FiltersSheet = ({ sheetId }: SheetProps<'filters'>) => {
  const sheetRef = useSheetRef();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();

  const filters = useFiltersStore((state) => state.filters);
  const toggleFavoriteFilter = useFiltersStore((state) => state.toggleFavoriteFilter);
  const toggleMealPlanFilter = useFiltersStore((state) => state.toggleMealPlanFilter);
  const toggleAllergenFilter = useFiltersStore((state) => state.toggleAllergenFilter);
  const toggleDietaryFilter = useFiltersStore((state) => state.toggleDietaryFilter);
  const resetFilters = useFiltersStore((state) => state.resetFilters);
  const sort = useFiltersStore((state) => state.sort);

  const activeCount = activeFilterCount(filters, sort);

  return (
    <AppSheet id={sheetId}>
      <SheetHeader
        title="Filters"
        align="center"
        leading={
          <SheetTextButton
            label="Reset"
            testID="filters-reset-button"
            disabled={activeCount === 0}
            onPress={() => {
              resetFilters();
              haptics.tap();
            }}
          />
        }
        titleAccessory={
          activeCount > 0 && (
            <Reanimated.View
              entering={reduceMotion ? undefined : ZoomIn.springify().damping(14)}
              exiting={reduceMotion ? undefined : ZoomOut.duration(140)}
              testID="filters-active-count"
              style={{
                height: 22,
                minWidth: 22,
                paddingHorizontal: 6,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.tint,
              }}
            >
              <RollingNumber value={activeCount} variant="footnote" emphasized tone="onTint" />
            </Reanimated.View>
          )
        }
        dismiss={{
          kind: 'done',
          testID: 'filters-done-button',
          onPress: () => sheetRef.current?.hide(),
        }}
      />
      <SheetScroll maxHeight={null}>
        <View className="px-4 pb-6">
          <SortSection />

          <SheetSectionTitle title="My items" />
          <View className="flex-row flex-wrap gap-2">
            <Chip
              label="Favorites"
              selected={filters.favorites}
              size="md"
              surface="sheet"
              leadingCircle
              onPress={toggleFavoriteFilter}
              leading={
                <View className="size-7 items-center justify-center">
                  <Heart
                    size={16}
                    color={filters.favorites ? '#FFFFFF' : theme.tint}
                    fill={filters.favorites ? '#FFFFFF' : 'transparent'}
                  />
                </View>
              }
            />
            <Chip
              label="Meal Plan"
              selected={filters.mealPlan}
              size="md"
              surface="sheet"
              leadingCircle
              onPress={toggleMealPlanFilter}
              leading={
                <View className="size-7 items-center justify-center">
                  <MealPlanIcon
                    size={16}
                    color={filters.mealPlan ? '#FFFFFF' : theme.tint}
                    filled={filters.mealPlan}
                  />
                </View>
              }
            />
          </View>

          <SheetSectionTitle title="Hide foods with" subtitle="Allergens to avoid" />
          <View className="flex-row flex-wrap gap-2">
            {allergens.map(([key, iconSource]) => (
              <IconChip
                key={key}
                id={key}
                testID={`filter-allergen-${key}`}
                iconSource={iconSource}
                isOn={!!filters.allergens[key]}
                onToggle={toggleAllergenFilter}
              />
            ))}
          </View>

          <SheetSectionTitle title="Only show" subtitle="Dietary preferences" />
          <View className="flex-row flex-wrap gap-2">
            {dietaryOptions.map(([key, iconSource]) => (
              <IconChip
                key={key}
                id={key}
                testID={`filter-diet-${key}`}
                iconSource={iconSource}
                isOn={!!filters.dietary[key]}
                onToggle={toggleDietaryFilter}
              />
            ))}
          </View>

          <Text variant="caption" paragraph tone="secondary" className="mt-6">
            Allergen and dietary data comes from University Housing and Dining and may not always be
            accurate. Use discretion when making dietary choices.
          </Text>
        </View>
      </SheetScroll>
    </AppSheet>
  );
};

export default FiltersSheet;
