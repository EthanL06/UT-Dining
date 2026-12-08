import { YEAR_IN_FOOD_COLORS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { Play } from 'lucide-react-native';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';

const TITLE = `${YEAR_IN_FOOD_YEAR} in Food`;
const CREAM = YEAR_IN_FOOD_COLORS.text;

export const YearInFoodLink = () => {
  const router = useRouter();
  return (
    <View className="mx-4 mb-3">
      <PressableScale
        testID="home-year-in-food"
        accessibilityRole="button"
        accessibilityLabel={`${TITLE}. Watch`}
        scaleTo={0.97}
        onPress={() => {
          haptics.tap();
          router.push('/year-in-food');
        }}
        className="flex-row items-center gap-x-2.5 px-4 py-3.5"
        style={{
          backgroundColor: YEAR_IN_FOOD_COLORS.background,
          borderRadius: 22,
          borderCurve: 'continuous',
        }}
      >
        <Play size={20} color={CREAM} fill={CREAM} />
        <Text variant="subheadline" emphasized className="flex-1" style={{ color: CREAM }}>
          {TITLE}
        </Text>
        <Text variant="subheadline" style={{ color: CREAM }}>
          Watch
        </Text>
      </PressableScale>
    </View>
  );
};
