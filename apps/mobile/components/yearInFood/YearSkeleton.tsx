import { YEAR_IN_FOOD_COLORS } from '@ut-dining/core/year-in-food';
import { View } from 'react-native';
import { SkeletonBar, SkeletonPulse } from '~/components/ui/Skeleton';
import type { StoryFrame } from './storyFrame';

const FAINT = YEAR_IN_FOOD_COLORS.faint;

export const YearSkeleton = ({ frame, segments }: { frame: StoryFrame; segments: string[] }) => (
  <SkeletonPulse
    label="Loading Year in Food"
    testID="year-skeleton"
    style={{ flex: 1, backgroundColor: YEAR_IN_FOOD_COLORS.background }}
  >
    <View
      className="absolute inset-x-[24px] flex-row gap-x-[4px]"
      style={{ top: frame.progressTop }}
    >
      {segments.map((id) => (
        <View key={id} className="flex-1">
          <SkeletonBar width="100%" height={3} radius={2} color={FAINT} />
        </View>
      ))}
    </View>
    <View
      className="absolute inset-x-[24px] justify-end gap-y-[24px]"
      style={{ top: frame.top, bottom: frame.bottom }}
    >
      <View className="gap-y-[8px]">
        <SkeletonBar width="92%" height={18} radius={0} color={FAINT} />
        <SkeletonBar width="48%" height={18} radius={0} color={FAINT} />
      </View>
      <SkeletonBar width="88%" height={100} radius={0} color={FAINT} />
      <View className="gap-y-[8px]">
        <SkeletonBar width="96%" height={18} radius={0} color={FAINT} />
        <SkeletonBar width="62%" height={18} radius={0} color={FAINT} />
      </View>
      <SkeletonBar width="100%" height={52} radius={0} color={FAINT} />
    </View>
  </SkeletonPulse>
);
