import { YEAR_IN_FOOD_COLORS, type YearCard } from '@ut-dining/core';
import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { YEAR_TEXT } from '~/utils/yearFonts';
import { YearCardView } from './YearCardView';

export const SHARE_IMAGE = { width: 360, height: 640, pixels: { width: 1080, height: 1920 } };

const SIDE = 24;

export const YearShareImage = ({
  card,
  ref,
}: {
  card: YearCard;
  ref?: Ref<ComponentRef<typeof View>>;
}) => (
  <View
    ref={ref}
    collapsable={false}
    testID="year-share-image"
    className="px-[24px] py-[84px]"
    style={{
      width: SHARE_IMAGE.width,
      height: SHARE_IMAGE.height,
      backgroundColor: YEAR_IN_FOOD_COLORS.background,
    }}
  >
    <YearCardView card={card} width={SHARE_IMAGE.width - SIDE * 2} still actions={null} />
    <View
      className="mt-[24px] flex-row items-center justify-between pt-[8px]"
      style={{ borderTopWidth: 2, borderTopColor: YEAR_IN_FOOD_COLORS.text }}
    >
      <Text style={YEAR_TEXT.mark}>UT Dining</Text>
      <Text style={YEAR_TEXT.footnote}>utdining.app</Text>
    </View>
  </View>
);

export const YearSharePreview = ({
  card,
  height,
  ref,
}: {
  card: YearCard;
  height: number;
  ref?: Ref<ComponentRef<typeof View>>;
}) => {
  const scale = height / SHARE_IMAGE.height;
  return (
    <View
      className="self-center overflow-hidden"
      style={{
        width: SHARE_IMAGE.width * scale,
        height,
        borderRadius: 16,
        borderCurve: 'continuous',
      }}
    >
      <View
        style={{
          width: SHARE_IMAGE.width,
          height: SHARE_IMAGE.height,
          transform: [{ scale }],
          transformOrigin: 'top left',
        }}
      >
        <YearShareImage card={card} ref={ref} />
      </View>
    </View>
  );
};
