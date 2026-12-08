import {
  blockDelays,
  type YearAlign,
  type YearCard,
  type YearScale,
} from '@ut-dining/core/year-in-food';
import { View } from 'react-native';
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
  return (
    <View
      testID={`year-card-${card.id}`}
      className={`flex-1 gap-y-[24px] ${fillsCard ? 'justify-start' : JUSTIFY[card.align]}`}
    >
      {card.blocks.map((block, index) => (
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
      ))}
    </View>
  );
};
