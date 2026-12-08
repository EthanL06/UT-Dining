import { YEAR_IN_FOOD_COLORS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useYearFonts } from '~/hooks/useYearFonts';
import { haptics } from '~/utils/haptics';
import { bigStyle, YEAR_TEXT } from '~/utils/yearFonts';

const TITLE = `${YEAR_IN_FOOD_YEAR} in Food`;

export const YearInFoodLink = () => {
  const router = useRouter();
  const fonts = useYearFonts();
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
        className="h-[80px] flex-row items-center justify-between px-[20px]"
        style={{
          backgroundColor: YEAR_IN_FOOD_COLORS.background,
          borderRadius: 22,
          borderCurve: 'continuous',
        }}
      >
        <View
          className="flex-1 flex-row items-center justify-between"
          style={{ opacity: fonts === 'ready' ? 1 : 0 }}
        >
          <Text style={bigStyle(44)} numberOfLines={1}>
            {TITLE}
          </Text>
          <Text style={YEAR_TEXT.verdict}>Watch</Text>
        </View>
      </PressableScale>
    </View>
  );
};
