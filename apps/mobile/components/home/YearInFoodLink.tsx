import { YEAR_HOURS, YEAR_IN_FOOD_COLORS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { Grain } from '~/components/yearInFood/Grain';
import { useYearFonts } from '~/hooks/useYearFonts';
import { haptics } from '~/utils/haptics';
import { YEAR_FONTS } from '~/utils/yearFonts';

const HEIGHT = 116;
const CHART_HEIGHT = HEIGHT - 15;
const PEAK = Math.max(...YEAR_HOURS);
const NOON = 12;
const BARS = YEAR_HOURS.map((value, hour) => ({ hour: `h${hour}`, value, peak: hour === NOON }));
const TITLE = {
  fontFamily: YEAR_FONTS.card,
  fontSize: 40,
  lineHeight: 44,
  letterSpacing: -0.4,
  color: YEAR_IN_FOOD_COLORS.text,
};

const HourBars = () => (
  <View
    className="absolute right-[18px] bottom-[15px] flex-row items-end gap-x-[2px]"
    style={{ height: CHART_HEIGHT }}
  >
    {BARS.map(({ hour, value, peak }) => (
      <View
        key={hour}
        className="w-[3.5px] rounded-t-[1px]"
        style={{
          height: Math.max(4, Math.round((value / PEAK) * (CHART_HEIGHT - 15))),
          backgroundColor: peak ? YEAR_IN_FOOD_COLORS.text : YEAR_IN_FOOD_COLORS.cardBar,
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
        className="justify-end overflow-hidden px-[18px] pb-[15.5px]"
        style={{
          height: HEIGHT,
          backgroundColor: YEAR_IN_FOOD_COLORS.background,
          borderRadius: 22,
          borderCurve: 'continuous',
        }}
      >
        <Grain />
        <HourBars />
        <View style={{ opacity: fonts === 'ready' ? 1 : 0 }}>
          <Text style={TITLE}>Year in Food</Text>
          <Text style={[TITLE, { marginTop: -8 }]}>{YEAR_IN_FOOD_YEAR}</Text>
        </View>
      </PressableScale>
    </View>
  );
};
