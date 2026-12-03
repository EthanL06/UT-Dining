import type { DishVote } from '@ut-dining/core';
import { Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { MealPlanIcon } from '~/components/MealPlanIcon';
import { HeartPop } from '~/components/motion/HeartPop';
import { VoteButton } from '~/components/ratings/VoteButton';
import { IconButton } from '~/components/ui/IconButton';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export const FoodActionBar = ({
  bottom,
  canRate,
  vote,
  onVote,
  isFavorite,
  onFavorite,
  canMealPlan,
  isMealPlan,
  onMealPlan,
}: {
  bottom: number;
  canRate: boolean;
  vote: DishVote | null;
  onVote: (value: DishVote) => void;
  isFavorite: boolean;
  onFavorite: () => void;
  canMealPlan: boolean;
  isMealPlan: boolean;
  onMealPlan: () => void;
}) => {
  const theme = useTheme();
  const compactFavorite = canRate && canMealPlan;
  return (
    <View
      className="absolute right-4 left-4 flex-row items-center gap-x-1.5 rounded-full p-2"
      style={{
        bottom,
        backgroundColor: theme.card,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      {canRate && (
        <>
          <VoteButton testID="food-liked-button" value={1} vote={vote} onVote={onVote} />
          <VoteButton testID="food-not-for-me-button" value={-1} vote={vote} onVote={onVote} />
          <View className="mx-0.5 h-7" style={{ width: 0.5, backgroundColor: theme.separator }} />
        </>
      )}
      {compactFavorite ? (
        <IconButton
          icon={Heart}
          testID="food-favorite-button"
          accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          onPress={onFavorite}
          size="lg"
          surface="fill"
          iconColor={isFavorite ? theme.tint : theme.label}
          iconFill={isFavorite ? theme.tint : undefined}
        />
      ) : (
        <PressableScale
          testID="food-favorite-button"
          accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          accessibilityRole="button"
          onPress={onFavorite}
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
      )}
      {canMealPlan && (
        <PressableScale
          testID="food-meal-plan-button"
          accessibilityLabel={isMealPlan ? 'Remove from meal plan' : 'Add to meal plan'}
          accessibilityRole="button"
          onPress={onMealPlan}
          containerStyle={{ flex: compactFavorite ? 1 : 1.4 }}
          className="h-12 flex-row items-center justify-center gap-x-2 rounded-full"
          style={{ backgroundColor: isMealPlan ? theme.tintSoft : theme.tint }}
        >
          <MealPlanIcon size={18} color={isMealPlan ? theme.tint : '#FFFFFF'} filled={isMealPlan} />
          <Text variant="callout" emphasized color={isMealPlan ? theme.tint : '#FFFFFF'}>
            {isMealPlan ? 'In Meal Plan' : 'Add to Meal Plan'}
          </Text>
        </PressableScale>
      )}
    </View>
  );
};
