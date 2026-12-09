import {
  AUTO_ADVANCE_MS,
  waitsForTap,
  YEAR_IN_FOOD_COLORS,
  type YearCard,
  yearScaleFor,
} from '@ut-dining/core/year-in-food';
import { useRouter } from 'expo-router';
import { Share, Volume2, VolumeX, X } from 'lucide-react-native';
import { useCallback, useEffect, useReducer, useState } from 'react';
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
import { useFeatureEnabled } from '~/hooks/useFeatureSwitches';
import { useVolumeButtons } from '~/hooks/useVolumeButtons';
import { useYearMusic, yearMusicAvailable } from '~/hooks/useYearMusic';
import { analytics } from '~/services/analytics/posthog';
import { haptics } from '~/utils/haptics';
import { yearShareContent } from '~/utils/shareContent';
import { initialYearStory, isPaused, yearStoryReducer } from '~/utils/yearStory';
import { Grain } from './Grain';
import { useStoryFrame } from './storyFrame';
import { YearCardView } from './YearCardView';

const CREAM = YEAR_IN_FOOD_COLORS.text;
const SIDE = 24;
const PREV_ZONE = 0.35;
const BUTTON = 44;
const BUTTON_GAP = 8;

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

export const YearStory = ({ cards }: { cards: YearCard[] }) => {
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
  const [canPlay] = useState(yearMusicAvailable);
  const [soundOn, setSoundOn] = useState(false);
  useYearMusic(card.id, soundOn && !paused, canPlay);
  useVolumeButtons(() => setSoundOn(true), canPlay && !soundOn);

  useEffect(() => {
    if (card.id !== 'your-year') analytics.capture('year_in_food_card', { card: card.id });
  }, [card.id]);

  const next = useCallback(() => dispatch({ type: 'next' }), []);
  const share = sharingOn
    ? () => {
        haptics.tap();
        dispatch({ type: 'hold' });
        void SheetManager.show('share', {
          context: 'year',
          payload: { content: yearShareContent(card) },
        }).then(() => dispatch({ type: 'release' }));
      }
    : null;

  const onTap = (event: GestureResponderEvent) => {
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
      <Grain />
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

      {canPlay && (
        <IconButton
          icon={soundOn ? Volume2 : VolumeX}
          accessibilityLabel={soundOn ? 'Turn Sound Off' : 'Turn Sound On'}
          testID="year-sound"
          size="lg"
          surface="outline"
          iconColor={CREAM}
          strokeWidth={2.4}
          onPress={() => {
            haptics.tap();
            setSoundOn((on) => !on);
          }}
          style={{ position: 'absolute', top: frame.closeTop, right: SIDE + BUTTON + BUTTON_GAP }}
        />
      )}

      {!last && share && (
        <View
          className="absolute inset-x-[24px] flex-row items-center justify-end"
          style={{ bottom: frame.chromeBottom }}
        >
          <Button
            label="Share"
            icon={Share}
            variant="posterOutline"
            size="lg"
            testID="year-share"
            onPress={share}
          />
        </View>
      )}
    </Pressable>
  );
};
