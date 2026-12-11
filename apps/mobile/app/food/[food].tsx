import { router, Stack, useLocalSearchParams } from 'expo-router';

import { Flag, Info, Share } from 'lucide-react-native';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';
import { SheetManager, SheetProvider } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AllergyBanner } from '~/components/allergies/AllergyBanner';
import { CaloriesCard } from '~/components/food/CaloriesCard';
import { FoodActionBar } from '~/components/food/FoodActionBar';
import { FoodSkeleton } from '~/components/food/FoodSkeleton';
import { openReport } from '~/components/report/openReport';
import { ReportSentToast } from '~/components/report/ReportSentToast';
import { SavedToast } from '~/components/SavedToast';
import { EmptyState } from '~/components/ui/EmptyState';
import { GroupedRow, GroupedSection, IconRow } from '~/components/ui/Grouped';
import { CloseButton, IconButton } from '~/components/ui/IconButton';
import { Image } from '~/components/ui/Image';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { Text } from '~/components/ui/Text';
import {
  ALLERGEN_ICONS,
  DAILY_VALUES,
  type FoodFlagKey,
  INDENTED_NUTRITION,
} from '~/data/AllergenInfo';
import { useAllergenConflict } from '~/hooks/useAllergenConflict';
import { useDishRating } from '~/hooks/useDishScores';
import { useFavorite } from '~/hooks/useFavorite';
import { useFavoriteActions, useIsFavoriteSaved } from '~/hooks/useFavorites';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { useFoodData } from '~/hooks/useFoodData';
import { analytics } from '~/services/analytics/posthog';
import { rateDish } from '~/services/ratings/ratings';
import { useDishVote } from '~/store/useDishVotesStore';
import { todayKey, useIsMealPlanItem } from '~/store/useMealPlanStore';
import { toggleMealPlanForFood } from '~/utils/foodActions';
import { haptics } from '~/utils/haptics';
import { dishShareContent } from '~/utils/shareContent';
import { type Theme, useTheme } from '~/utils/theme';
import { displayNutrient } from '~/utils/utils';

const MACROS = [
  { key: 'protein', label: 'Protein' },
  { key: 'total_carbohydrates', label: 'Carbs' },
  { key: 'total_fat', label: 'Fat' },
] as const;

const iconKey = (name: string) => name.toLowerCase().replaceAll(' ', '_') as FoodFlagKey;

const Tile = ({ label, value, theme }: { label: string; value: string; theme: Theme }) => (
  <View
    className="flex-1 px-3.5 py-3"
    style={{ backgroundColor: theme.card, borderRadius: 22, borderCurve: 'continuous' }}
  >
    <Text variant="caption" tone="secondary">
      {label}
    </Text>
    <Text variant="title3">{value}</Text>
  </View>
);

const percentOfDailyValue = (key: string, value: unknown) => {
  const dailyValue = DAILY_VALUES[key];
  if (!dailyValue || value === null || value === undefined) return undefined;
  return `${Math.round((Number.parseFloat(String(value)) / dailyValue) * 100)}%`;
};

export const FoodDetail = ({ pushed = false }: { pushed?: boolean }) => {
  const params = useLocalSearchParams<{
    food: string;
    menu: string;
    category: string;
    location: string;
    favorite: string;
    date: string;
  }>();
  const { food, menu, category, location, favorite, date } = params;
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sharingOn = useFeatureEnabled('sharing');
  const favoriteActions = useFavoriteActions();
  const isFavoriteSaved = useIsFavoriteSaved(food ?? '', location ?? '');
  const isFavorite = useFavorite(food ?? '', location ?? '', isFavoriteSaved);
  const planDate = date || todayKey();
  const canMealPlan = planDate >= todayKey();
  const isMealPlan = useIsMealPlanItem(
    { name: food, locationName: location, menuName: menu, categoryName: category },
    planDate,
  );

  const rating = useDishRating(location ?? '', food ?? '', planDate);
  const vote = useDishVote(location ?? '', food ?? '');

  const { status, foodItem, nutritionData, allergenList, dietaryList } = useFoodData({
    location,
    menu,
    category,
    food,
    fromFavorites: favorite === 'true',
    date,
  });

  const conflict = useAllergenConflict(foodItem?.allergens);
  const flaggedAllergens: readonly string[] =
    conflict.kind === 'conflict' ? conflict.allergens : [];

  const trackScreen = useEffectEvent(() => {
    analytics.screen(`${food}`, { location, menu, category });
  });
  useEffect(() => {
    trackScreen();
  }, []);

  const context = { location, menu, category, date: planDate };
  const nutritionRows = nutritionData.filter(
    (item) =>
      item.key !== 'Serving Size' &&
      item.key !== 'Calories' &&
      item.key !== 'Protein' &&
      item.key !== 'Total Carbohydrates',
  );
  const tags = [...allergenList, ...dietaryList];

  return (
    <SheetProvider context="food">
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <Stack.Screen options={{ title: 'Food' }} />
        <OverflowScrollView
          divider={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        >
          <View
            className="flex-row items-center justify-between px-4 pb-2"
            style={{ paddingTop: pushed ? insets.top + 8 : 16 }}
          >
            <CloseButton
              testID="back-button"
              size="lg"
              surface="glass"
              onPress={() => router.back()}
            />
            <View className="flex-row gap-x-2">
              {sharingOn && foodItem?.name && location && menu && (
                <IconButton
                  icon={Share}
                  testID="food-share-button"
                  accessibilityLabel="Share"
                  size="lg"
                  surface="glass"
                  iconSize={19}
                  onPress={() => {
                    if (!foodItem.name) return;
                    void SheetManager.show('share', {
                      context: 'food',
                      payload: {
                        content: dishShareContent(
                          {
                            name: foodItem.name,
                            location,
                            meal: menu,
                            date: planDate,
                            nutrition: foodItem.nutrition,
                          },
                          todayKey(),
                        ),
                      },
                    });
                  }}
                />
              )}
              <IconButton
                icon={Info}
                testID="food-info-button"
                accessibilityLabel="About nutrition info"
                size="lg"
                surface="glass"
                onPress={() => {
                  void SheetManager.show('food-info', { context: 'food' });
                }}
              />
            </View>
          </View>

          {status === 'loading' && <FoodSkeleton />}

          {(status === 'missing' || status === 'error') && (
            <EmptyState
              testID="food-unavailable"
              title={
                status === 'missing'
                  ? "This food isn't on the menu anymore"
                  : "Couldn't load this food"
              }
              body={
                status === 'missing'
                  ? 'The menu may have changed since you opened it.'
                  : 'Close this and try again.'
              }
            />
          )}

          {foodItem && (
            <>
              <View className="px-5 pb-3">
                <Text variant="title1">{foodItem.name}</Text>
                <Text variant="subheadline" tone="secondary" className="mt-0.5">
                  {[location, menu, category].filter(Boolean).join(' · ')}
                </Text>
              </View>

              <AllergyBanner conflict={conflict} />

              <CaloriesCard
                servingSize={displayNutrient(foodItem.nutrition?.serving_size)}
                calories={displayNutrient(foodItem.nutrition?.calories)}
                rating={rating}
              />

              <View className="mx-4 mb-5 flex-row gap-x-2">
                {MACROS.map((macro) => (
                  <Tile
                    key={macro.key}
                    label={macro.label}
                    value={displayNutrient(foodItem.nutrition?.[macro.key])}
                    theme={theme}
                  />
                ))}
              </View>

              {tags.length > 0 && (
                <View className="mx-4 mb-5 flex-row flex-wrap gap-2">
                  {tags.map((tag) => (
                    <View
                      key={tag}
                      className="h-8 flex-row items-center gap-x-1.5 rounded-full pr-3 pl-1.5"
                      style={{
                        backgroundColor: theme.card,
                        borderWidth: flaggedAllergens.includes(iconKey(tag)) ? 1.5 : 0,
                        borderColor: theme.danger,
                      }}
                    >
                      <Image
                        source={ALLERGEN_ICONS[iconKey(tag)]}
                        className="size-5 rounded-full"
                        contentFit="contain"
                      />
                      <Text variant="footnote">{tag}</Text>
                    </View>
                  ))}
                </View>
              )}

              <GroupedSection header="Nutrition Facts">
                {nutritionRows.map((item, index) => {
                  const isKnown = item.value !== null && item.value !== undefined;
                  const indented = INDENTED_NUTRITION.has(item.key);
                  const percent = isKnown ? percentOfDailyValue(item.key, item.value) : undefined;
                  return (
                    <GroupedRow
                      key={item.key}
                      isFirst={index === 0}
                      title={
                        <Text
                          variant="callout"
                          tone={indented ? 'secondary' : 'primary'}
                          style={{ paddingLeft: indented ? 14 : 0 }}
                        >
                          {item.key}
                        </Text>
                      }
                      trailing={
                        <View className="flex-row items-center gap-x-3">
                          <Text variant="subheadline" tone="secondary">
                            {displayNutrient(item.value)}
                          </Text>
                          <Text variant="subheadline" emphasized className="w-10 text-right">
                            {percent ?? ''}
                          </Text>
                        </View>
                      }
                    />
                  );
                })}
              </GroupedSection>

              <GroupedSection header="Ingredients">
                <View className="px-4 py-3">
                  <Text variant="subheadline" paragraph tone="secondary">
                    {foodItem.nutrition?.ingredients || 'Not listed'}
                  </Text>
                </View>
              </GroupedSection>

              <GroupedSection>
                <IconRow
                  isFirst
                  testID="report-dish-row"
                  separatorInset={58}
                  Icon={Flag}
                  color={theme.tint}
                  title="Report Wrong Info"
                  showChevron
                  onPress={() => {
                    openReport({
                      location: location ?? '',
                      start: 'dish',
                      foodName: food,
                      date: planDate,
                      meal: menu,
                    });
                  }}
                />
              </GroupedSection>
            </>
          )}
        </OverflowScrollView>

        {foodItem && (
          <FoodActionBar
            bottom={insets.bottom + 8}
            canRate={rating.kind !== 'unavailable'}
            vote={vote}
            onVote={(value) => {
              if (!foodItem.name || !location) return;
              haptics.selection();
              rateDish(location, foodItem.name, vote === value ? 0 : value);
            }}
            isFavorite={isFavorite}
            onFavorite={() => {
              if (isFavorite) haptics.remove();
              else haptics.success();
              void favoriteActions.toggle(foodItem, context);
            }}
            canMealPlan={canMealPlan}
            isMealPlan={isMealPlan}
            onMealPlan={() => {
              if (isMealPlan) haptics.remove();
              else haptics.success();
              toggleMealPlanForFood(foodItem, context);
            }}
          />
        )}
        <ReportSentToast bottom={insets.bottom + (foodItem ? 84 : 12)} />
        <SavedToast bottom={insets.bottom + (foodItem ? 84 : 12)} />
      </View>
    </SheetProvider>
  );
};

const FoodScreen = () => <FoodDetail />;

export default FoodScreen;
