import { type DishRatingView, ratingCount } from '@ut-dining/core';
import { Flame, ThumbsUp } from 'lucide-react-native';
import { View } from 'react-native';
import { withSectionBoundary } from '~/components/ui/SectionBoundary';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const CaloriesCardContent = ({
  servingSize,
  calories,
  rating,
}: {
  servingSize: string;
  calories: string;
  rating: DishRatingView;
}) => {
  const theme = useTheme();
  return (
    <View className="mx-4 mb-2">
      <View
        className="flex-row items-center px-4 py-3"
        style={{ backgroundColor: theme.card, borderRadius: 22, borderCurve: 'continuous' }}
      >
        <View className="flex-1">
          <Text variant="caption" tone="secondary">
            Calories · {servingSize}
          </Text>
          <Text variant="largeTitle">{calories}</Text>
        </View>
        {rating.kind === 'scored' ? (
          <>
            <View
              className="mx-4 my-0.5 self-stretch"
              style={{ width: 0.5, backgroundColor: theme.separator }}
            />
            <View
              className="flex-1"
              testID="food-rating-score"
              accessible
              accessibilityLabel={`${rating.percent}% liked, ${ratingCount(rating.total)}`}
            >
              <Text variant="caption" tone="secondary">
                {ratingCount(rating.total)}
              </Text>
              <View className="flex-row items-center gap-x-1.5">
                <ThumbsUp size={24} color={theme.tint} fill={theme.tint} strokeWidth={1.5} />
                <Text
                  variant="largeTitle"
                  color={theme.tint}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {rating.percent}%
                </Text>
              </View>
            </View>
          </>
        ) : (
          <Flame size={30} color={theme.tint} fill={theme.tint} />
        )}
      </View>
    </View>
  );
};

export const CaloriesCard = withSectionBoundary('calories-card', CaloriesCardContent);
