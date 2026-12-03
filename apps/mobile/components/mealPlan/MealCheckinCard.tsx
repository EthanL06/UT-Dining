import type { DishVote } from '@ut-dining/core';
import { X } from 'lucide-react-native';
import { View } from 'react-native';
import { VoteButton } from '~/components/ratings/VoteButton';
import { GlassButton } from '~/components/ui/Glass';
import { Text } from '~/components/ui/Text';
import { rateDish } from '~/services/ratings/ratings';
import { useDishVote } from '~/store/useDishVotesStore';
import { haptics } from '~/utils/haptics';
import type { CheckinFood, MealCheckin } from '~/utils/mealCheckin';
import { useTheme } from '~/utils/theme';

const CheckinRow = ({ food, isFirst }: { food: CheckinFood; isFirst: boolean }) => {
  const theme = useTheme();
  const vote = useDishVote(food.locationName, food.name);
  const onVote = (value: DishVote) => {
    haptics.selection();
    rateDish(food.locationName, food.name, vote === value ? 0 : value);
  };
  return (
    <View className="min-h-14 flex-row items-center gap-x-2 py-2 pr-3 pl-4">
      {!isFirst && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            left: 16,
            height: 0.5,
            backgroundColor: theme.separator,
          }}
        />
      )}
      <View className="flex-1">
        <Text variant="callout" numberOfLines={2}>
          {food.name}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {food.categoryName}
        </Text>
      </View>
      <VoteButton
        testID={`checkin-liked-${food.name}`}
        size={44}
        value={1}
        vote={vote}
        onVote={onVote}
      />
      <VoteButton
        testID={`checkin-not-for-me-${food.name}`}
        size={44}
        value={-1}
        vote={vote}
        onVote={onVote}
      />
    </View>
  );
};

export const MealCheckinCard = ({
  checkin,
  onDismiss,
}: {
  checkin: MealCheckin;
  onDismiss: () => void;
}) => {
  const theme = useTheme();
  const foods = [...new Map(checkin.foods.map((food) => [food.name, food])).values()];
  return (
    <View
      testID="meal-checkin-card"
      className="mx-4 mb-5 overflow-hidden"
      style={{ backgroundColor: theme.card, borderRadius: 26, borderCurve: 'continuous' }}
    >
      <View className="flex-row items-center justify-between pt-3.5 pr-3 pb-1.5 pl-4">
        <View className="flex-1">
          <Text variant="headline">How was {checkin.meal.toLowerCase()}?</Text>
          <Text variant="footnote" tone="secondary">
            {checkin.locationName}
          </Text>
        </View>
        <GlassButton
          testID="meal-checkin-dismiss"
          accessibilityLabel="Dismiss"
          size={32}
          fallbackColor={theme.fill}
          onPress={onDismiss}
        >
          <X size={16} color={theme.label} />
        </GlassButton>
      </View>
      {foods.map((food, index) => (
        <CheckinRow key={food.id} food={food} isFirst={index === 0} />
      ))}
    </View>
  );
};
