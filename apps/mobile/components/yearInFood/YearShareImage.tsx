import {
  SHARE_FRAME,
  YEAR_IN_FOOD_COLORS,
  YEAR_SCALE_COMPACT,
  type YearCard,
} from '@ut-dining/core/year-in-food';
import type { ComponentRef, Ref } from 'react';
import { View } from 'react-native';
import { Text } from '~/components/ui/Text';
import { YEAR_TEXT } from '~/utils/yearFonts';
import { Grain } from './Grain';
import { YearCardView } from './YearCardView';

export const SHARE_IMAGE = {
  width: SHARE_FRAME.width,
  height: SHARE_FRAME.height,
  pixels: { width: 1080, height: 1920 },
};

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
    className="px-[24px] py-[72px]"
    style={{
      width: SHARE_IMAGE.width,
      height: SHARE_IMAGE.height,
      backgroundColor: YEAR_IN_FOOD_COLORS.background,
    }}
  >
    <Grain />
    <YearCardView
      card={card}
      width={SHARE_FRAME.width - SHARE_FRAME.side * 2}
      scale={YEAR_SCALE_COMPACT}
      still
      actions={null}
    />
    <View
      className="mt-[16px] flex-row items-center justify-between pt-[8px]"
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
