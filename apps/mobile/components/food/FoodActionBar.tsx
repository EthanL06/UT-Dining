import type { DishVote } from '@ut-dining/core';
import { Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { MealPlanIcon } from '~/components/MealPlanIcon';
import { HeartPop } from '~/components/motion/HeartPop';
import { VoteButton } from '~/components/ratings/VoteButton';
import { Button } from '~/components/ui/Button';
import { IconButton } from '~/components/ui/IconButton';
import { Divider } from '~/components/ui/Separator';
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
        shadowColor: theme.shadow,
        shadowOpacity: 0.15,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      {canRate && (
        <>
          <VoteButton testID="food-liked-button" value={1} vote={vote} onVote={onVote} />
          <VoteButton testID="food-not-for-me-button" value={-1} vote={vote} onVote={onVote} />
          <Divider vertical className="mx-0.5 h-7" />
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
        <Button
          testID="food-favorite-button"
          accessibilityLabel={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          label={isFavorite ? 'Favorited' : 'Favorite'}
          size="lg"
          variant="secondary"
          fullWidth
          containerStyle={{ flex: 1 }}
          icon={
            <HeartPop
              filled={isFavorite}
              size={18}
              color={isFavorite ? theme.tint : theme.label}
              fillColor={theme.tint}
            />
          }
          onPress={onFavorite}
        />
      )}
      {canMealPlan && (
        <Button
          testID="food-meal-plan-button"
          accessibilityLabel={isMealPlan ? 'Remove from meal plan' : 'Add to meal plan'}
          label={isMealPlan ? 'In Meal Plan' : 'Add to Meal Plan'}
          size="lg"
          variant={isMealPlan ? 'tinted' : 'primary'}
          fullWidth
          containerStyle={{ flex: compactFavorite ? 1 : 1.4 }}
          icon={
            <MealPlanIcon
              size={18}
              color={isMealPlan ? theme.tint : theme.onTint}
              filled={isMealPlan}
            />
          }
          onPress={onMealPlan}
        />
      )}
    </View>
  );
};
