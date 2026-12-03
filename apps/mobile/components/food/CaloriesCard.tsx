import type { DishRatingView } from '@ut-dining/core';
import { Flame, ThumbsUp } from 'lucide-react-native';
import { View } from 'react-native';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import { Text } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

const RatingHalf = ({ rating }: { rating: DishRatingView }) => {
  const theme = useTheme();
  switch (rating.kind) {
    case 'unavailable':
      return null;
    case 'loading':
      return (
        <SkeletonPulse label="Loading ratings" style={{ gap: 8, paddingVertical: 4 }}>
          <SkeletonBar width={64} height={11} />
          <SkeletonBar width={84} height={28} radius={8} />
        </SkeletonPulse>
      );
    case 'few':
      return (
        <View testID="food-rating-few">
          <Text variant="caption" tone="secondary">
            Ratings
          </Text>
          <Text variant="headline" tone="secondary" className="mt-2">
            Not enough yet
          </Text>
        </View>
      );
    case 'scored':
      return (
        <View
          testID="food-rating-score"
          accessible
          accessibilityLabel={`${rating.percent}% liked, ${rating.total} ratings`}
        >
          <Text variant="caption" tone="secondary">
            {rating.total} ratings
          </Text>
          <View className="flex-row items-center gap-x-1.5">
            <ThumbsUp size={24} color={theme.tint} fill={theme.tint} strokeWidth={1.5} />
            <Text variant="largeTitle" color={theme.tint} style={{ fontVariant: ['tabular-nums'] }}>
              {rating.percent}%
            </Text>
          </View>
        </View>
      );
  }
};

export const CaloriesCard = ({
  servingSize,
  calories,
  rating,
}: {
  servingSize: string;
  calories: string;
  rating: DishRatingView;
}) => {
  const theme = useTheme();
  const showRating = rating.kind !== 'unavailable';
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
        {showRating ? (
          <>
            <View
              className="mx-4 my-0.5 self-stretch"
              style={{ width: 0.5, backgroundColor: theme.separator }}
            />
            <View className="flex-1">
              <RatingHalf rating={rating} />
            </View>
          </>
        ) : (
          <Flame size={30} color={theme.tint} fill={theme.tint} />
        )}
      </View>
    </View>
  );
};
