import { Check } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import Reanimated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '~/utils/theme';

const FILL_SPRING = { damping: 14, stiffness: 320, mass: 0.6 };
const PRESS_SPRING = { damping: 10, stiffness: 380, mass: 0.5 };

export const SelectionCheck = ({ selected }: { selected: boolean }) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(selected ? 1 : 0);
  const pulse = useSharedValue(1);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const target = selected ? 1 : 0;
    if (reduceMotion) {
      fill.value = withTiming(target, { duration: 120 });
      return;
    }
    fill.value = withSpring(target, FILL_SPRING);
    pulse.value = withSequence(
      withTiming(selected ? 0.82 : 0.9, { duration: 70 }),
      withSpring(1, PRESS_SPRING),
    );
  }, [selected, reduceMotion, fill, pulse]);

  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const fillStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: fill.value }
      : { opacity: Math.min(1, fill.value * 2), transform: [{ scale: fill.value }] },
  );
  const checkStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: fill.value }
      : {
          opacity: Math.max(0, fill.value * 2 - 1),
          transform: [
            { scale: 0.5 + fill.value * 0.5 },
            { rotate: `${(1 - fill.value) * -30}deg` },
          ],
        },
  );

  return (
    <Reanimated.View
      className="size-6 items-center justify-center rounded-full"
      style={[{ borderWidth: 1.5, borderColor: theme.tertiaryLabel }, ringStyle]}
    >
      <Reanimated.View
        className="absolute size-6 items-center justify-center rounded-full"
        style={[{ backgroundColor: theme.tint }, fillStyle]}
      >
        <Reanimated.View style={checkStyle}>
          <Check size={15} color="#FFFFFF" strokeWidth={3} />
        </Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
};
