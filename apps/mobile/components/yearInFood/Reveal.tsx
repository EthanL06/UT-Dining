import type { YearReveal } from '@ut-dining/core/year-in-food';
import { type ReactNode, useEffect } from 'react';
import { type TextStyle, View } from 'react-native';
import Reanimated, {
  Easing,
  type EasingFunction,
  type EasingFunctionFactory,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '~/components/ui/Text';

const MASK = Easing.bezier(0.2, 0.9, 0.1, 1);
const WIPE = Easing.bezier(0.65, 0, 0.35, 1);
const DROP = Easing.bezier(0.3, 1.5, 0.5, 1);
const SQUEEZE = Easing.bezier(0.16, 1, 0.3, 1);
const GROW = Easing.bezier(0.7, 0, 0.2, 1);

export const useEntrance = (
  delay: number,
  still: boolean,
  duration: number,
  easing: EasingFunction | EasingFunctionFactory = MASK,
): SharedValue<number> => {
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    progress.value = withDelay(delay, withTiming(1, { duration, easing }));
  }, [delay, still, duration, easing, progress]);
  return progress;
};

export const MaskUp = ({
  delay,
  still,
  duration = 900,
  children,
}: {
  delay: number;
  still: boolean;
  duration?: number;
  children: ReactNode;
}) => {
  const progress = useEntrance(delay, still, duration);
  const height = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: still || (height.value > 0 && progress.value > 0) ? 1 : 0,
    transform: [{ translateY: (1 - progress.value) * height.value * 1.1 }],
  }));
  return (
    <View className="overflow-hidden">
      <Reanimated.View
        style={style}
        onLayout={(event) => {
          height.value = event.nativeEvent.layout.height;
        }}
      >
        {children}
      </Reanimated.View>
    </View>
  );
};

export const FadeIn = ({
  delay,
  still,
  children,
}: {
  delay: number;
  still: boolean;
  children: ReactNode;
}) => {
  const progress = useEntrance(delay, still, 500, Easing.ease);
  const style = useAnimatedStyle(() => ({ opacity: progress.value }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
};

const Word = ({
  word,
  delay,
  still,
  drop,
  style,
}: {
  word: string;
  delay: number;
  still: boolean;
  drop: boolean;
  style: TextStyle;
}) => {
  const progress = useEntrance(delay, still, drop ? 700 : 550, drop ? DROP : MASK);
  const size = style.fontSize ?? 17;
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 2),
    transform: drop
      ? [
          { translateY: (1 - progress.value) * -0.8 * size },
          { rotate: `${(1 - progress.value) * -4}deg` },
        ]
      : [{ translateY: (1 - progress.value) * 0.6 * size }],
  }));
  return (
    <Reanimated.View style={animated}>
      <Text style={style}>{`${word} `}</Text>
    </Reanimated.View>
  );
};

const Wipe = ({
  delay,
  still,
  cover,
  children,
}: {
  delay: number;
  still: boolean;
  cover: string;
  children: ReactNode;
}) => {
  const progress = useEntrance(delay, still, 1100, WIPE);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - progress.value }] }));
  return (
    <View>
      {children}
      <Reanimated.View
        pointerEvents="none"
        className="absolute inset-0"
        style={[{ backgroundColor: cover, transformOrigin: 'right' }, style]}
      />
    </View>
  );
};

export const RevealText = ({
  text,
  kind,
  delay,
  still,
  style,
  cover,
}: {
  text: string;
  kind: YearReveal;
  delay: number;
  still: boolean;
  style: TextStyle;
  cover: string;
}) => {
  switch (kind) {
    case 'mask':
      return (
        <MaskUp delay={delay} still={still}>
          <Text style={style}>{text}</Text>
        </MaskUp>
      );
    case 'wipe':
      return (
        <Wipe delay={delay} still={still} cover={cover}>
          <Text style={style}>{text}</Text>
        </Wipe>
      );
    case 'words':
    case 'drop':
      return (
        <View className="flex-row flex-wrap" accessible accessibilityLabel={text}>
          {text.split(' ').map((word, index) => (
            <Word
              // biome-ignore lint/suspicious/noArrayIndexKey: a headline can repeat a word, and its words never reorder
              key={`${word}-${index}`}
              word={word}
              delay={delay + index * 110}
              still={still}
              drop={kind === 'drop'}
              style={style}
            />
          ))}
        </View>
      );
  }
};

export const Squeeze = ({
  delay,
  still,
  children,
}: {
  delay: number;
  still: boolean;
  children: ReactNode;
}) => {
  const progress = useEntrance(delay, still, 1400, SQUEEZE);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 5),
    transform: [{ scaleX: 1 + (1 - progress.value) * 1.6 }],
  }));
  return (
    <Reanimated.View
      className="absolute inset-x-0 top-0"
      style={[{ transformOrigin: 'left' }, style]}
    >
      {children}
    </Reanimated.View>
  );
};

export const GrowBar = ({
  delay,
  still,
  height,
  color,
}: {
  delay: number;
  still: boolean;
  height: number;
  color: string;
}) => {
  const progress = useEntrance(delay, still, 900, GROW);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: progress.value }] }));
  return (
    <Reanimated.View
      className="flex-1"
      style={[{ height, backgroundColor: color, transformOrigin: 'bottom' }, style]}
    />
  );
};
