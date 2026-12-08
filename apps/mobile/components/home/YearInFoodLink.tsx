import { YEAR_HOURS, YEAR_IN_FOOD_COLORS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useYearFonts } from '~/hooks/useYearFonts';
import { haptics } from '~/utils/haptics';
import { YEAR_FONTS } from '~/utils/yearFonts';

const HEIGHT = 112;
const CHART_HEIGHT = HEIGHT - 18;
const PEAK = Math.max(...YEAR_HOURS);
const NOON = 12;
const BARS = YEAR_HOURS.map((value, hour) => ({ hour: `h${hour}`, value, peak: hour === NOON }));
const TITLE = {
  fontFamily: YEAR_FONTS.bold,
  fontSize: 34,
  lineHeight: 34,
  color: YEAR_IN_FOOD_COLORS.text,
};

const HourBars = () => (
  <View
    className="absolute right-[20px] bottom-[18px] flex-row items-end gap-x-[2px]"
    style={{ height: CHART_HEIGHT }}
  >
    {BARS.map(({ hour, value, peak }) => (
      <View
        key={hour}
        className="w-[4px] rounded-t-[1px]"
        style={{
          height: Math.max(4, Math.round((value / PEAK) * (CHART_HEIGHT + 6))),
          backgroundColor: peak ? YEAR_IN_FOOD_COLORS.text : YEAR_IN_FOOD_COLORS.bar,
        }}
      />
    ))}
  </View>
);

export const YearInFoodLink = () => {
  const router = useRouter();
  const fonts = useYearFonts();
  return (
    <View className="mx-4 mb-3">
      <PressableScale
        testID="home-year-in-food"
        accessibilityRole="button"
        accessibilityLabel={`Year in Food ${YEAR_IN_FOOD_YEAR}`}
        accessibilityHint="Watch the year at the dining halls"
        scaleTo={0.97}
        onPress={() => {
          haptics.tap();
          router.push('/year-in-food');
        }}
        className="justify-end overflow-hidden px-[20px] pb-[16px]"
        style={{
          height: HEIGHT,
          backgroundColor: YEAR_IN_FOOD_COLORS.background,
          borderRadius: 22,
          borderCurve: 'continuous',
        }}
      >
        <HourBars />
        <View style={{ opacity: fonts === 'ready' ? 1 : 0 }}>
          <Text style={TITLE}>Year in Food</Text>
          <Text style={TITLE}>{YEAR_IN_FOOD_YEAR}</Text>
        </View>
      </PressableScale>
    </View>
  );
};
