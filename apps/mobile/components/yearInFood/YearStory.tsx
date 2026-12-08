import {
  AUTO_ADVANCE_MS,
  waitsForTap,
  YEAR_IN_FOOD_COLORS,
  type YearCard,
  yearScaleFor,
} from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { Info, Share, X } from 'lucide-react-native';
import { useCallback, useEffect, useReducer } from 'react';
import { type GestureResponderEvent, Pressable, useWindowDimensions, View } from 'react-native';
import { SheetManager } from 'react-native-actions-sheet';
import Reanimated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Button } from '~/components/ui/Button';
import { IconButton } from '~/components/ui/IconButton';
import { Text } from '~/components/ui/Text';
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { analytics } from '~/services/analytics/posthog';
import { haptics } from '~/utils/haptics';
import { yearShareContent } from '~/utils/shareContent';
import { YEAR_TEXT } from '~/utils/yearFonts';
import { SILENT, type YearSound } from '~/utils/yearSound';
import { initialYearStory, isPaused, yearStoryReducer } from '~/utils/yearStory';
import { useStoryFrame } from './storyFrame';
import { YearCardView } from './YearCardView';

const CREAM = YEAR_IN_FOOD_COLORS.text;
const SIDE = 24;
const PREV_ZONE = 0.35;

const Segment = ({
  state,
  running,
  onDone,
}: {
  state: 'done' | 'current' | 'todo';
  running: boolean;
  onDone: () => void;
}) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (state !== 'current' || !running) {
      cancelAnimation(progress);
      return;
    }
    const left = Math.max(0, 1 - progress.value) * AUTO_ADVANCE_MS;
    progress.value = withTiming(1, { duration: left, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
  }, [state, running, progress, onDone]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <View
      className="h-[3px] flex-1 overflow-hidden rounded-[2px]"
      style={{ backgroundColor: state === 'done' ? CREAM : YEAR_IN_FOOD_COLORS.faint }}
    >
      {state === 'current' && (
        <Reanimated.View
          className="h-[3px] w-full"
          style={[{ backgroundColor: CREAM, transformOrigin: 'left' }, fill]}
        />
      )}
    </View>
  );
};

export const YearStory = ({ cards, sound = SILENT }: { cards: YearCard[]; sound?: YearSound }) => {
  const router = useRouter();
  const frame = useStoryFrame();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const sharingOn = useFeatureEnabled('sharing');
  const [state, dispatch] = useReducer(yearStoryReducer(cards.length), initialYearStory);
  const card = cards[state.index] ?? cards[0];
  const last = state.index === cards.length - 1;
  const waits = waitsForTap(card, state.index, cards.length, state.picked !== null);
  const paused = isPaused(state);

  useEffect(() => {
    sound.cardShown(card.id);
    if (card.id !== 'your-year') analytics.capture('year_in_food_card', { card: card.id });
  }, [card.id, sound]);

  useEffect(() => {
    if (paused) sound.pause();
    else sound.resume();
  }, [paused, sound]);

  useEffect(() => () => sound.stop(), [sound]);

  const next = useCallback(() => dispatch({ type: 'next' }), []);
  const share = sharingOn
    ? () => {
        haptics.tap();
        dispatch({ type: 'hold' });
        void SheetManager.show('share', { payload: { content: yearShareContent(card) } }).then(() =>
          dispatch({ type: 'release' }),
        );
      }
    : null;

  const onTap = (event: GestureResponderEvent) => {
    if (state.overlay === 'info') {
      dispatch({ type: 'closeInfo' });
      return;
    }
    haptics.selection();
    dispatch({ type: event.nativeEvent.pageX < width * PREV_ZONE ? 'prev' : 'next' });
  };

  return (
    <Pressable
      testID="year-story"
      accessibilityLabel="Year in Food"
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        dispatch({ type: event.nativeEvent.actionName === 'decrement' ? 'prev' : 'next' })
      }
      onPress={onTap}
      onLongPress={() => dispatch({ type: 'hold' })}
      onPressOut={() => {
        if (state.held) dispatch({ type: 'release' });
      }}
      delayLongPress={220}
      className="flex-1"
      style={{ backgroundColor: YEAR_IN_FOOD_COLORS.background }}
    >
      <View
        className="absolute inset-x-[24px] flex-row gap-x-[4px]"
        style={{ top: frame.progressTop }}
      >
        {cards.map((item, index) => (
          <Segment
            key={`${item.id}-${state.run}-${index === state.index ? 'now' : 'idle'}`}
            state={index < state.index ? 'done' : index === state.index ? 'current' : 'todo'}
            running={index === state.index && !waits && !paused}
            onDone={next}
          />
        ))}
      </View>

      <View
        className="absolute inset-x-[24px]"
        style={{ top: frame.top, bottom: last ? frame.lastBottom : frame.bottom }}
      >
        <YearCardView
          key={`${card.id}-${state.run}`}
          card={card}
          width={width - SIDE * 2}
          scale={yearScaleFor(height - frame.top - frame.bottom)}
          still={reduceMotion}
          actions={{
            picked: state.picked,
            onPick: (id) => {
              haptics.success();
              dispatch({ type: 'pick', id });
            },
            onNext: next,
            onRestart: () => dispatch({ type: 'restart' }),
            onShare: share,
          }}
        />
      </View>

      <IconButton
        icon={X}
        accessibilityLabel="Close"
        testID="year-close"
        size="lg"
        surface="outline"
        iconColor={CREAM}
        strokeWidth={2.4}
        onPress={() => router.back()}
        style={{ position: 'absolute', top: frame.closeTop, right: SIDE }}
      />

      {!last && (
        <View
          className="absolute inset-x-[24px] flex-row items-center justify-between"
          style={{ bottom: frame.chromeBottom }}
        >
          <IconButton
            icon={Info}
            accessibilityLabel="About this card"
            testID="year-info"
            size="xl"
            surface="outline"
            iconColor={CREAM}
            onPress={() => dispatch({ type: state.overlay === 'info' ? 'closeInfo' : 'info' })}
          />
          {share && (
            <Button
              label="Share"
              icon={Share}
              variant="posterOutline"
              size="lg"
              testID="year-share"
              onPress={share}
            />
          )}
        </View>
      )}

      <View
        pointerEvents="none"
        className="absolute inset-x-[24px] p-[16px]"
        style={{
          bottom: frame.chromeBottom + 64,
          backgroundColor: CREAM,
          opacity: state.overlay === 'info' ? 1 : 0,
        }}
        accessibilityElementsHidden={state.overlay !== 'info'}
        accessibilityLiveRegion="polite"
      >
        <Text style={[YEAR_TEXT.footnote, { color: YEAR_IN_FOOD_COLORS.background }]}>
          {card.source}
        </Text>
      </View>
    </Pressable>
  );
};
