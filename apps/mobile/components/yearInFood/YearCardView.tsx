import {
  blockDelays,
  type YearAlign,
  type YearCard,
  type YearScale,
} from '@ut-dining/core/year-in-food';
import { useState } from 'react';
import { View } from 'react-native';
import { fitScale } from './fitScale';
import { Block, type CardActions } from './YearBlocks';

const JUSTIFY: Record<YearAlign, 'justify-start' | 'justify-center' | 'justify-end'> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
};

export const YearCardView = ({
  card,
  width,
  scale,
  still,
  actions,
}: {
  card: YearCard;
  width: number;
  scale: YearScale;
  still: boolean;
  actions: CardActions | null;
}) => {
  const delays = blockDelays(card.blocks);
  const fillsCard = card.blocks.some((block) => block.kind === 'end');
  const [size, setSize] = useState({ frame: 0, content: 0 });
  const fit = fitScale(size.frame, size.content);
  const blocks = card.blocks.map((block, index) => (
    <Block
      // biome-ignore lint/suspicious/noArrayIndexKey: a card's blocks are fixed and never reorder
      key={index}
      block={block}
      reveal={card.reveal}
      delay={delays[index] ?? 0}
      width={width}
      scale={scale}
      still={still}
      actions={actions}
    />
  ));
  if (fillsCard) {
    return (
      <View testID={`year-card-${card.id}`} className="flex-1 justify-start gap-y-[24px]">
        {blocks}
      </View>
    );
  }
  return (
    <View
      testID={`year-card-${card.id}`}
      className={`flex-1 ${fit < 1 ? 'justify-start' : JUSTIFY[card.align]}`}
      onLayout={(event) => {
        const frame = event.nativeEvent.layout.height;
        setSize((last) => (last.frame === frame ? last : { ...last, frame }));
      }}
    >
      <View
        className="gap-y-[24px]"
        style={fit < 1 ? { transform: [{ scale: fit }], transformOrigin: 'top left' } : undefined}
        onLayout={(event) => {
          const content = event.nativeEvent.layout.height;
          setSize((last) => (last.content === content ? last : { ...last, content }));
        }}
      >
        {blocks}
      </View>
    </View>
  );
};
