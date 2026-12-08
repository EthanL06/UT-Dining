import {
  isCountable,
  QUIZ_ANSWER,
  QUIZ_OPTIONS,
  quizVerdict,
  YEAR_IN_FOOD_COLORS,
  type YearBlock,
  type YearReveal,
  type YearRow,
  type YearScale,
  type YearTile,
} from '@ut-dining/core/year-in-food';
import { Share } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '~/components/ui/Button';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { bigStyle, fitBigSize, YEAR_FONTS, YEAR_TEXT } from '~/utils/yearFonts';
import { Counter } from './Counter';
import { FadeIn, GrowBar, MaskUp, RevealText, Squeeze } from './Reveal';

const CREAM = YEAR_IN_FOOD_COLORS.text;
const ORANGE = YEAR_IN_FOOD_COLORS.background;
const FAINT = YEAR_IN_FOOD_COLORS.faint;

export type CardActions = {
  picked: string | null;
  onPick: (id: string) => void;
  onNext: () => void;
  onRestart: () => void;
  onShare: (() => void) | null;
};

const Big = ({
  text,
  size,
  width,
  scale,
  delay,
  still,
}: {
  text: string;
  size: 'xl' | 'l' | 'q';
  width: number;
  scale: YearScale;
  delay: number;
  still: boolean;
}) => {
  const countable = isCountable(text);
  const fontSize =
    size === 'xl' ? fitBigSize(text, scale.bigBase, width) : size === 'l' ? scale.bigLarge : 44;
  const style = bigStyle(fontSize, size === 'q' ? YEAR_FONTS.question : YEAR_FONTS.big);
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text}>
      <Text style={[style, { opacity: 0 }]} numberOfLines={countable ? 1 : undefined}>
        {text}
      </Text>
      <Squeeze delay={delay} still={still}>
        {countable ? (
          <Counter text={text} delay={delay} still={still} style={style} />
        ) : (
          <Text style={style}>{text}</Text>
        )}
      </Squeeze>
    </View>
  );
};

const Rows = ({ rows, delay, still }: { rows: YearRow[]; delay: number; still: boolean }) => (
  <View>
    {rows.map((row, index) => (
      <MaskUp key={row.label} delay={delay + index * 160} still={still}>
        <View
          className="flex-row items-baseline justify-between py-[10px]"
          style={{ borderTopWidth: 2, borderTopColor: CREAM }}
        >
          <Text style={YEAR_TEXT.rowLabel}>{row.label}</Text>
          <Text style={YEAR_TEXT.rowValue}>{row.value}</Text>
        </View>
      </MaskUp>
    ))}
  </View>
);

const Bars = ({
  values,
  highlight,
  axis,
  label,
  height,
  delay,
  still,
}: {
  values: number[];
  highlight: number;
  axis: string[];
  label: string;
  height: number;
  delay: number;
  still: boolean;
}) => {
  const max = Math.max(...values);
  return (
    <View accessible accessibilityLabel={label}>
      <View className="flex-row items-end gap-x-[3px]" style={{ height }}>
        {values.map((value, index) => (
          <GrowBar
            // biome-ignore lint/suspicious/noArrayIndexKey: bars are a fixed series in order
            key={index}
            delay={delay + index * 45}
            still={still}
            height={Math.max(3, Math.round((height * value) / max))}
            color={index === highlight ? CREAM : YEAR_IN_FOOD_COLORS.bar}
          />
        ))}
      </View>
      <View className="mt-[8px] flex-row justify-between">
        {axis.map((tick, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: axis ticks can be blank and never reorder
          <Text key={index} style={YEAR_TEXT.axis}>
            {tick}
          </Text>
        ))}
      </View>
    </View>
  );
};

const List = ({ items, delay, still }: { items: string[]; delay: number; still: boolean }) => (
  <View>
    {items.map((item, index) => (
      <MaskUp key={item} delay={delay + index * 150} still={still}>
        <Text
          className="py-[6px]"
          style={[YEAR_TEXT.listItem, { borderTopWidth: 2, borderTopColor: FAINT }]}
        >
          {item}
        </Text>
      </MaskUp>
    ))}
  </View>
);

const Summary = ({ tiles, delay, still }: { tiles: YearTile[]; delay: number; still: boolean }) => (
  <View className="flex-row flex-wrap justify-between">
    {tiles.map((tile, index) => (
      <View key={tile.label} className="w-[48%] pt-[6px] pb-[10px]">
        <View style={{ borderTopWidth: 2, borderTopColor: CREAM }} />
        <MaskUp delay={delay + index * 70} still={still} duration={500}>
          <View className="pt-[6px]">
            <Text style={YEAR_TEXT.tileValue} numberOfLines={1}>
              {tile.value}
            </Text>
            <Text style={YEAR_TEXT.tileLabel} numberOfLines={2}>
              {tile.label}
            </Text>
          </View>
        </MaskUp>
      </View>
    ))}
  </View>
);

const Quiz = ({
  question,
  width,
  scale,
  delay,
  still,
  actions,
}: {
  question: string;
  width: number;
  scale: YearScale;
  delay: number;
  still: boolean;
  actions: CardActions | null;
}) => {
  const picked = actions?.picked ?? null;
  return (
    <View className="gap-y-[24px]">
      <Big text={question} size="q" width={width} scale={scale} delay={delay} still={still} />
      <FadeIn delay={delay + 1100} still={still}>
        <View className="gap-y-[12px]">
          {QUIZ_OPTIONS.map((option) => {
            const right = picked !== null && option.id === QUIZ_ANSWER;
            const mark = right ? 'Busiest' : picked === option.id ? 'Your guess' : '';
            return (
              <PressableScale
                key={option.id}
                testID={`year-guess-${option.id}`}
                accessibilityRole="button"
                accessibilityLabel={mark ? `${option.label}, ${mark}` : option.label}
                disabled={!actions || picked !== null}
                onPress={() => actions?.onPick(option.id)}
                className="h-[52px] flex-row items-center justify-between px-[16px]"
                style={{
                  borderWidth: 2,
                  borderColor: CREAM,
                  backgroundColor: right ? CREAM : 'transparent',
                }}
              >
                <Text style={[YEAR_TEXT.option, { color: right ? ORANGE : CREAM }]}>
                  {option.label}
                </Text>
                <Text style={[YEAR_TEXT.option, { color: right ? ORANGE : CREAM }]}>{mark}</Text>
              </PressableScale>
            );
          })}
          <View
            className="gap-y-[12px] pt-[4px]"
            style={{ opacity: picked === null ? 0 : 1 }}
            pointerEvents={picked === null ? 'none' : 'auto'}
            accessibilityElementsHidden={picked === null}
          >
            <Text style={YEAR_TEXT.verdict}>{quizVerdict(picked ?? QUIZ_ANSWER)}</Text>
            <Button
              label="See the Whole Day"
              variant="poster"
              shape="square"
              size="xl"
              fullWidth
              testID="year-guess-next"
              onPress={() => actions?.onNext()}
            />
          </View>
        </View>
      </FadeIn>
    </View>
  );
};

export const Block = ({
  block,
  reveal,
  delay,
  width,
  scale,
  still,
  actions,
}: {
  block: YearBlock;
  reveal: YearReveal;
  delay: number;
  width: number;
  scale: YearScale;
  still: boolean;
  actions: CardActions | null;
}) => {
  switch (block.kind) {
    case 'head':
      return (
        <RevealText
          text={block.text}
          kind={reveal}
          delay={delay}
          still={still}
          style={YEAR_TEXT.head}
          cover={ORANGE}
        />
      );
    case 'big':
      return (
        <Big
          text={block.text}
          size={block.size}
          width={width}
          scale={scale}
          delay={delay}
          still={still}
        />
      );
    case 'line':
      return (
        <RevealText
          text={block.text}
          kind="mask"
          delay={delay}
          still={still}
          style={YEAR_TEXT.line}
          cover={ORANGE}
        />
      );
    case 'rows':
      return <Rows rows={block.rows} delay={delay} still={still} />;
    case 'bars':
      return (
        <Bars
          values={block.values}
          highlight={block.highlight}
          axis={block.axis}
          label={block.label}
          height={scale.barHeight}
          delay={delay}
          still={still}
        />
      );
    case 'list':
      return <List items={block.items} delay={delay} still={still} />;
    case 'quiz':
      return (
        <Quiz
          question={block.question}
          width={width}
          scale={scale}
          delay={1400}
          still={still}
          actions={actions}
        />
      );
    case 'summary':
      return <Summary tiles={block.tiles} delay={delay} still={still} />;
    case 'start':
      return actions ? (
        <FadeIn delay={delay} still={still}>
          <Button
            label="Start"
            variant="poster"
            shape="square"
            size="xl"
            fullWidth
            testID="year-start"
            onPress={actions.onNext}
          />
        </FadeIn>
      ) : null;
    case 'end':
      return actions ? (
        <View className="mt-auto gap-y-[12px]">
          {actions.onShare && (
            <Button
              label="Share to Your Story"
              variant="poster"
              shape="square"
              size="xl"
              fullWidth
              icon={Share}
              testID="year-share-story"
              onPress={actions.onShare}
            />
          )}
          <Button
            label="Watch Again"
            variant="posterOutline"
            shape="square"
            size="xl"
            fullWidth
            testID="year-watch-again"
            onPress={actions.onRestart}
          />
        </View>
      ) : null;
  }
};
