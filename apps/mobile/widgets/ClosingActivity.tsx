import {
  Circle,
  HStack,
  Image,
  ProgressView,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import type { ClosingActivityProps } from '~/utils/closingActivity';

const ClosingActivity = (props: ClosingActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const c =
    env.colorScheme === 'dark'
      ? {
          card: '#1C1C1EEB',
          text: '#FFFFFF',
          soft: '#98989F',
          ring: '#FFFFFF',
          disc: '#E8762B',
          muted: '#48484A',
        }
      : {
          card: '#FFFFFFE0',
          text: '#000000',
          soft: '#6C6C70',
          ring: '#1C1C1E',
          disc: '#BF5700',
          muted: '#8E8E93',
        };
  const island = { text: '#FFFFFF', soft: '#98989F', ring: '#FFFFFF', disc: '#E8762B' };
  const closed = env.isStale === true || Date.now() >= props.closesAt;
  const interval = { lower: new Date(props.startedAt), upper: new Date(props.closesAt) };

  const ring = (size: number, disc: string, ringColor: string) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      {closed ? null : (
        <ProgressView
          timerInterval={interval}
          countsDown
          modifiers={[
            progressViewStyle('circular'),
            tint(ringColor),
            frame({ width: size, height: size }),
          ]}
        />
      )}
      <Circle
        modifiers={[
          foregroundStyle(closed ? c.muted : disc),
          frame({ width: size * 0.8, height: size * 0.8 }),
        ]}
      />
      <Image systemName="fork.knife" size={size * 0.36} color="#FFFFFF" />
    </ZStack>
  );

  const timer = (size: number, color: string, width: number) =>
    closed ? (
      <Text
        modifiers={[
          font({ size: Math.max(15, size * 0.6), weight: 'semibold' }),
          foregroundStyle(c.soft),
        ]}
      >
        Closed
      </Text>
    ) : (
      <Text
        timerInterval={interval}
        countsDown
        modifiers={[
          font({ size, weight: 'semibold' }),
          monospacedDigit(),
          foregroundStyle(color),
          multilineTextAlignment('trailing'),
          lineLimit(1),
          minimumScaleFactor(0.6),
          frame({ width, alignment: 'trailing' }),
        ]}
      />
    );

  const title = (text: string, soft: string) => (
    <VStack alignment="leading" spacing={2}>
      <Text
        modifiers={[font({ size: 17, weight: 'semibold' }), foregroundStyle(text), lineLimit(1)]}
      >
        {props.name}
      </Text>
      <Text modifiers={[font({ size: 15 }), foregroundStyle(soft), lineLimit(1)]}>
        {closed ? props.opensLabel : props.closesLabel}
      </Text>
    </VStack>
  );

  return {
    banner: (
      <HStack
        spacing={14}
        modifiers={[padding({ horizontal: 18, vertical: 16 }), activityBackgroundTint(c.card)]}
      >
        {ring(56, c.disc, c.ring)}
        {title(c.text, c.soft)}
        <Spacer />
        {timer(34, c.text, 120)}
      </HStack>
    ),
    expandedLeading: (
      <HStack modifiers={[padding({ leading: 6, top: 6 })]}>
        {ring(48, island.disc, island.ring)}
      </HStack>
    ),
    expandedCenter: (
      <HStack modifiers={[padding({ top: 6 })]}>
        {title(island.text, island.soft)}
        <Spacer />
      </HStack>
    ),
    expandedTrailing: (
      <HStack modifiers={[padding({ trailing: 6, top: 6 })]}>{timer(32, island.text, 110)}</HStack>
    ),
    compactLeading: ring(24, island.disc, island.ring),
    compactTrailing: timer(15, island.text, 56),
    minimal: ring(24, island.disc, island.ring),
  };
};

export const ClosingLiveActivity = createLiveActivity<ClosingActivityProps>(
  'ClosingCountdown',
  ClosingActivity,
);
