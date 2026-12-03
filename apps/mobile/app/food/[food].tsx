import { router, Stack, useLocalSearchParams } from 'expo-router';

import { Flag, Flame, Info, Share } from 'lucide-react-native';
import { useEffect, useEffectEvent } from 'react';
import { View } from 'react-native';
import { SheetManager, SheetProvider } from 'react-native-actions-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AllergyBanner } from '~/components/allergies/AllergyBanner';
import { FoodSkeleton } from '~/components/food/FoodSkeleton';
import { MealPlanIcon } from '~/components/MealPlanIcon';
import { HeartPop } from '~/components/motion/HeartPop';
import { openReport } from '~/components/report/openReport';
import { ReportSentToast } from '~/components/report/ReportSentToast';
import { GroupedRow, GroupedSection, IconSquare } from '~/components/ui/Grouped';
import { CloseButton, IconButton } from '~/components/ui/IconButton';
import { Image } from '~/components/ui/Image';
import { OverflowScrollView } from '~/components/ui/OverflowScrollView';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import {
  ALLERGEN_ICONS,
  DAILY_VALUES,
  type FoodFlagKey,
  INDENTED_NUTRITION,
} from '~/data/AllergenInfo';
import { useAllergenConflict } from '~/hooks/useAllergenConflict';
import { useFavorite } from '~/hooks/useFavorite';
import { useFavoriteActions, useIsFavoriteSaved } from '~/hooks/useFavorites';
import { useFoodData } from '~/hooks/useFoodData';
import { analytics } from '~/services/analytics/posthog';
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
  const favoriteActions = useFavoriteActions();
  const isFavoriteSaved = useIsFavoriteSaved(food ?? '', location ?? '');
  const isFavorite = useFavorite(food ?? '', location ?? '', isFavoriteSaved);
  const planDate = date || todayKey();
  const canMealPlan = planDate >= todayKey();
  const isMealPlan = useIsMealPlanItem(
    { name: food, locationName: location, menuName: menu, categoryName: category },
    planDate,
  );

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
              {foodItem?.name && location && menu && (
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
            <View className="mx-8 mt-16 items-center gap-y-1.5" testID="food-unavailable">
              <Text variant="headline" className="text-center">
                {status === 'missing'
                  ? "This food isn't on the menu anymore"
                  : "Couldn't load this food"}
              </Text>
              <Text variant="subheadline" tone="secondary" className="text-center">
                {status === 'missing'
                  ? 'The menu may have changed since you opened it.'
                  : 'Close this and try again.'}
              </Text>
            </View>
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

              <View className="mx-4 mb-2">
                <View
                  className="flex-row items-center justify-between px-4 py-3.5"
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 22,
                    borderCurve: 'continuous',
                  }}
                >
                  <View>
                    <Text variant="caption" tone="secondary">
                      Calories · {displayNutrient(foodItem.nutrition?.serving_size)}
                    </Text>
                    <Text variant="largeTitle">
                      {displayNutrient(foodItem.nutrition?.calories)}
                    </Text>
                  </View>
                  <Flame size={30} color={theme.tint} fill={theme.tint} />
                </View>
              </View>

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
                <GroupedRow
                  isFirst
                  testID="report-dish-row"
                  separatorInset={58}
                  leading={<IconSquare Icon={Flag} color={theme.tint} />}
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
          <View
            className="absolute right-4 left-4 flex-row gap-x-2 rounded-full p-2"
            style={{
              bottom: insets.bottom + 8,
              backgroundColor: theme.card,
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 6 },
            }}
          >
            <PressableScale
              testID="food-favorite-button"
              accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              accessibilityRole="button"
              onPress={async () => {
                if (isFavorite) haptics.remove();
                else haptics.success();
                await favoriteActions.toggle(foodItem, context);
              }}
              containerStyle={{ flex: 1 }}
              className="h-12 flex-row items-center justify-center gap-x-2 rounded-full"
              style={{ backgroundColor: theme.fill }}
            >
              <HeartPop
                filled={isFavorite}
                size={18}
                color={isFavorite ? theme.tint : theme.label}
                fillColor={theme.tint}
              />
              <Text variant="callout" emphasized>
                {isFavorite ? 'Favorited' : 'Favorite'}
              </Text>
            </PressableScale>
            {canMealPlan && (
              <PressableScale
                testID="food-meal-plan-button"
                accessibilityLabel={isMealPlan ? 'Remove from meal plan' : 'Add to meal plan'}
                accessibilityRole="button"
                onPress={() => {
                  if (isMealPlan) haptics.remove();
                  else haptics.success();
                  toggleMealPlanForFood(foodItem, context);
                }}
                containerStyle={{ flex: 1.4 }}
                className="h-12 flex-row items-center justify-center gap-x-2 rounded-full"
                style={{ backgroundColor: isMealPlan ? theme.tintSoft : theme.tint }}
              >
                <MealPlanIcon
                  size={18}
                  color={isMealPlan ? theme.tint : '#FFFFFF'}
                  filled={isMealPlan}
                />
                <Text variant="callout" emphasized color={isMealPlan ? theme.tint : '#FFFFFF'}>
                  {isMealPlan ? 'In Meal Plan' : 'Add to Meal Plan'}
                </Text>
              </PressableScale>
            )}
          </View>
        )}
        <ReportSentToast bottom={insets.bottom + (foodItem ? 84 : 12)} />
      </View>
    </SheetProvider>
  );
};

const FoodScreen = () => <FoodDetail />;

export default FoodScreen;
