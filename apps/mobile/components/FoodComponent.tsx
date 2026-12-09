import { canRateDish, conflictText, type MenuScoreView } from '@ut-dining/core';
import { Link, router } from 'expo-router';
import { Check, Heart } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import { AllergyWarning } from '~/components/allergies/AllergyWarning';
import { MealPlanIcon } from '~/components/MealPlanIcon';
import { MenuScore, menuScoreLabel } from '~/components/ratings/MenuScore';
import { Image } from '~/components/ui/Image';
import { Text } from '~/components/ui/Text';
import { ALLERGEN_ICONS } from '~/data/AllergenInfo';
import { useAllergenConflict } from '~/hooks/useAllergenConflict';
import { useFavorite } from '~/hooks/useFavorite';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import type { FoodItem } from '~/services/database/database';
import { rateDish } from '~/services/ratings/ratings';
import { useDishVote } from '~/store/useDishVotesStore';
import { todayKey, useIsMealPlanItem } from '~/store/useMealPlanStore';
import { toggleMealPlanForFood } from '~/utils/foodActions';
import { haptics } from '~/utils/haptics';
import { dishShareContent } from '~/utils/shareContent';
import { useTheme } from '~/utils/theme';
import { displayNutrient } from '~/utils/utils';

export type RowPosition = 'single' | 'first' | 'middle' | 'last';

const RADIUS = 26;

const cornerStyle = (position: RowPosition) => ({
  borderTopLeftRadius: position === 'single' || position === 'first' ? RADIUS : 0,
  borderTopRightRadius: position === 'single' || position === 'first' ? RADIUS : 0,
  borderBottomLeftRadius: position === 'single' || position === 'last' ? RADIUS : 0,
  borderBottomRightRadius: position === 'single' || position === 'last' ? RADIUS : 0,
});

const NO_SCORE: MenuScoreView = { kind: 'none' };

type SelectionProps = {
  selecting: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onSelectMultiple: () => void;
};

const FoodComponent = ({
  food,
  selectedMenu,
  categoryName,
  location,
  date,
  onFavorite,
  isFavorite: savedFavorite,
  isFavoriteScreen = false,
  showExtraInfo = true,
  canMealPlan = true,
  position = 'single',
  selection,
  subtitle,
  score = NO_SCORE,
}: {
  food: FoodItem;
  selectedMenu: string;
  categoryName: string;
  location: string;
  date?: string;
  onFavorite: (food: FoodItem) => Promise<void>;
  isFavorite: boolean;
  isFavoriteScreen?: boolean;
  showExtraInfo?: boolean;
  canMealPlan?: boolean;
  position?: RowPosition;
  selection?: SelectionProps;
  subtitle?: string;
  score?: MenuScoreView;
}) => {
  const planDate = date || todayKey();
  const isMealPlan = useIsMealPlanItem(
    {
      name: food.name as string,
      locationName: location,
      menuName: selectedMenu,
      categoryName,
    },
    planDate,
  );
  const isFavorite = useFavorite(food.name as string, location, savedFavorite);
  const vote = useDishVote(location, food.name ?? '');
  const ratingsOn = useFeatureEnabled('ratings');
  const sharingOn = useFeatureEnabled('sharing');
  const canRate = ratingsOn && Boolean(food.name) && canRateDish(planDate, todayKey());
  const rate = (value: 1 | -1) => {
    if (!food.name) return;
    haptics.selection();
    rateDish(location, food.name, vote === value ? 0 : value);
  };
  const theme = useTheme();
  const conflict = useAllergenConflict(food.allergens);
  const context = { location, menu: selectedMenu, category: categoryName, date: planDate };
  const href = {
    pathname: '/dish/[food]' as const,
    params: {
      food: food.name as string,
      menu: selectedMenu,
      category: categoryName,
      location,
      favorite: isFavoriteScreen ? 'true' : 'false',
      ...(date ? { date } : {}),
    },
  };
  const share = () => {
    if (!food.name) return;
    void SheetManager.show('share', {
      payload: {
        content: dishShareContent(
          {
            name: food.name,
            location,
            meal: selectedMenu,
            date: planDate,
            nutrition: food.nutrition,
          },
          todayKey(),
        ),
      },
    });
  };
  const isFirstRow = position === 'single' || position === 'first';
  const accessibilityLabel = [
    food.name,
    showExtraInfo ? menuScoreLabel(score) : null,
    showExtraInfo ? `${displayNutrient(food.nutrition?.calories)} kcal` : null,
    conflictText(conflict),
    isFavorite ? 'favorite' : null,
    isMealPlan ? 'in meal plan' : null,
  ]
    .filter(Boolean)
    .join(', ');

  const row = (pressed: boolean) => (
    <View
      className="min-h-[60px] flex-row items-center gap-x-3 px-4 py-2.5"
      style={{ backgroundColor: pressed ? theme.fill : theme.card }}
    >
      {!isFirstRow && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            left: selection?.selecting ? 52 : 16,
            height: 0.5,
            backgroundColor: theme.separator,
          }}
        />
      )}
      {selection?.selecting && (
        <View
          className="size-6 items-center justify-center rounded-full"
          style={
            selection.selected
              ? { backgroundColor: theme.tint }
              : { borderWidth: 1.5, borderColor: theme.tertiaryLabel }
          }
        >
          {selection.selected && <Check size={15} color="#FFFFFF" strokeWidth={3} />}
        </View>
      )}
      <View className="flex-1">
        <Text variant="callout" numberOfLines={2}>
          {food.name}
        </Text>
        {subtitle !== undefined && (
          <Text variant="footnote" tone="secondary">
            {subtitle}
          </Text>
        )}
        {showExtraInfo && subtitle === undefined && (
          <View className="items-start gap-y-[3px]">
            <Text variant="footnote" tone="secondary">
              {displayNutrient(food.nutrition?.calories)} kcal ·{' '}
              {displayNutrient(food.nutrition?.protein)} protein ·{' '}
              {displayNutrient(food.nutrition?.total_carbohydrates)} carbs ·{' '}
              {displayNutrient(food.nutrition?.total_fat)} fat
            </Text>
            {food.allergens && Object.values(food.allergens).some((value) => value === true) && (
              <View className="flex-row flex-wrap items-center gap-1.5">
                {Object.entries(food.allergens).map(([key, value]) =>
                  value === true ? (
                    <Image
                      key={key}
                      source={ALLERGEN_ICONS[key as keyof typeof ALLERGEN_ICONS]}
                      className="size-[15px] rounded-full"
                      contentFit="contain"
                    />
                  ) : null,
                )}
              </View>
            )}
          </View>
        )}
        <AllergyWarning conflict={conflict} />
      </View>
      {showExtraInfo && isFavorite && <Heart size={15} color={theme.tint} fill={theme.tint} />}
      {showExtraInfo && isMealPlan && <MealPlanIcon size={15} color={theme.tint} filled />}
      {showExtraInfo && <MenuScore view={score} />}
    </View>
  );

  const content = selection?.selecting ? (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selection.selected }}
      onPress={() => {
        haptics.selection();
        selection.onToggleSelect();
      }}
    >
      {({ pressed }) => row(pressed)}
    </Pressable>
  ) : (
    <Link href={href} asChild>
      <Link.Trigger withAppleZoom>
        <Pressable>{({ pressed }) => row(pressed)}</Pressable>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        {canMealPlan && (
          <Link.MenuAction
            icon={isMealPlan ? 'minus.circle' : 'fork.knife'}
            onPress={() => toggleMealPlanForFood(food, context)}
          >
            {isMealPlan ? 'Remove from Meal Plan' : 'Add to Meal Plan'}
          </Link.MenuAction>
        )}
        <Link.MenuAction
          icon={isFavorite ? 'heart.slash' : 'heart'}
          onPress={() => onFavorite(food)}
        >
          {isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
        </Link.MenuAction>
        {canRate && (
          <Link.Menu inline>
            <Link.MenuAction
              icon={vote === 1 ? 'hand.thumbsup.fill' : 'hand.thumbsup'}
              onPress={() => rate(1)}
            >
              Liked It
            </Link.MenuAction>
            <Link.MenuAction
              icon={vote === -1 ? 'hand.thumbsdown.fill' : 'hand.thumbsdown'}
              onPress={() => rate(-1)}
            >
              Not for Me
            </Link.MenuAction>
          </Link.Menu>
        )}
        {selection && (
          <Link.Menu inline>
            <Link.MenuAction icon="checkmark.circle" onPress={selection.onSelectMultiple}>
              Select Multiple
            </Link.MenuAction>
          </Link.Menu>
        )}
        {sharingOn && (
          <Link.Menu inline>
            <Link.MenuAction icon="square.and.arrow.up" onPress={share}>
              Share
            </Link.MenuAction>
          </Link.Menu>
        )}
      </Link.Menu>
    </Link>
  );

  return (
    <View className="mx-4 overflow-hidden" style={cornerStyle(position)}>
      {selection?.selecting ? (
        content
      ) : (
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityActions={[
            { name: 'activate' },
            ...(canMealPlan
              ? [
                  {
                    name: 'mealPlan',
                    label: isMealPlan ? 'Remove from Meal Plan' : 'Add to Meal Plan',
                  },
                ]
              : []),
            {
              name: 'favorite',
              label: isFavorite ? 'Remove from Favorites' : 'Add to Favorites',
            },
            ...(canRate
              ? [
                  { name: 'liked', label: 'Liked It' },
                  { name: 'notForMe', label: 'Not for Me' },
                ]
              : []),
            ...(sharingOn ? [{ name: 'share', label: 'Share' }] : []),
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'activate') router.push(href);
            if (nativeEvent.actionName === 'mealPlan') toggleMealPlanForFood(food, context);
            if (nativeEvent.actionName === 'favorite') void onFavorite(food);
            if (nativeEvent.actionName === 'share') share();
            if (nativeEvent.actionName === 'liked') rate(1);
            if (nativeEvent.actionName === 'notForMe') rate(-1);
          }}
        >
          {content}
        </View>
      )}
    </View>
  );
};

export default FoodComponent;
