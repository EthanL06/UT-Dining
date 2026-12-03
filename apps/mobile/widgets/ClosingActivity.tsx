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
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  layoutPriority,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  offset,
  padding,
  progressViewStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';
import type { ClosingActivityProps } from '~/utils/closingActivity';

type Palette = {
  text: string | { type: 'hierarchical'; style: 'primary' };
  soft: string | { type: 'hierarchical'; style: 'secondary' };
  ring: string | { type: 'hierarchical'; style: 'primary' };
  disc: string;
};

const ClosingActivity = (props: ClosingActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const lockScreen: Palette = {
    text: { type: 'hierarchical', style: 'primary' },
    soft: { type: 'hierarchical', style: 'secondary' },
    ring: { type: 'hierarchical', style: 'primary' },
    disc: '#BF5700',
  };
  const island: Palette = { text: '#FFFFFF', soft: '#98989F', ring: '#FFFFFF', disc: '#E8762B' };
  const muted = '#8E8E93';
  const closed = env.isStale === true || Date.now() >= props.closesAt;
  const interval = { lower: new Date(props.startedAt), upper: new Date(props.closesAt) };

  const ring = (size: number, p: Palette) => (
    <ZStack modifiers={[frame({ width: size, height: size })]}>
      {closed ? null : (
        <ProgressView
          timerInterval={interval}
          countsDown
          modifiers={[
            progressViewStyle('circular'),
            labelsHidden(),
            font({ size: 1 }),
            foregroundStyle('transparent'),
            tint(p.ring),
            frame({ width: size, height: size }),
          ]}
        />
      )}
      <Circle
        modifiers={[
          foregroundStyle(closed ? muted : p.disc),
          frame({ width: size * 0.8, height: size * 0.8 }),
        ]}
      />
      <Image systemName="fork.knife" size={size * 0.36} color="#FFFFFF" />
    </ZStack>
  );

  const timer = (size: number, p: Palette, width: number) =>
    closed ? (
      <Text
        modifiers={[
          font({ size: Math.max(15, size * 0.6), weight: 'semibold' }),
          foregroundStyle(p.soft),
          lineLimit(1),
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
          foregroundStyle(p.text),
          multilineTextAlignment('trailing'),
          lineLimit(1),
          minimumScaleFactor(0.6),
          frame({ width, alignment: 'trailing' }),
        ]}
      />
    );

  const title = (p: Palette) => (
    <VStack alignment="leading" spacing={2} modifiers={[layoutPriority(1)]}>
      <Text
        modifiers={[
          font({ size: 17, weight: 'semibold' }),
          foregroundStyle(p.text),
          lineLimit(1),
          minimumScaleFactor(0.8),
        ]}
      >
        {props.name}
      </Text>
      <Text
        modifiers={[
          font({ size: 15 }),
          foregroundStyle(p.soft),
          lineLimit(1),
          minimumScaleFactor(0.8),
        ]}
      >
        {closed ? props.opensLabel : props.closesLabel}
      </Text>
    </VStack>
  );

  const row = (p: Palette, ringSize: number, timerSize: number, timerWidth: number) => (
    <HStack spacing={12}>
      {ring(ringSize, p)}
      {title(p)}
      <Spacer />
      {timer(timerSize, p, timerWidth)}
    </HStack>
  );

  return {
    banner: (
      <HStack modifiers={[padding({ horizontal: 16, vertical: 14 })]}>
        {row(lockScreen, 50, 30, 104)}
      </HStack>
    ),
    expandedBottom: (
      <HStack modifiers={[padding({ horizontal: 4 }), offset({ x: 0, y: -7 })]}>
        {row(island, 46, 28, 96)}
      </HStack>
    ),
    compactLeading: ring(24, island),
    compactTrailing: timer(15, island, 56),
    minimal: ring(24, island),
  };
};

export const ClosingLiveActivity = createLiveActivity<ClosingActivityProps>(
  'ClosingCountdown',
  ClosingActivity,
);
