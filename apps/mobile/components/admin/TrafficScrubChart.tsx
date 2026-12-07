import {
  axisTicks,
  chartPaths,
  hoverIndexAt,
  niceMax,
  pointFraction,
  type TrafficInterval,
  type TrafficSeries,
} from '@ut-dining/core';
import { useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const HEIGHT = 190;

type TrafficScrubChartProps = {
  series: TrafficSeries;
  buckets: string[];
  interval: TrafficInterval;
  label: string;
  onScrub: (index: number | null) => void;
};

export const TrafficScrubChart = ({
  series,
  buckets,
  interval,
  label,
  onScrub,
}: TrafficScrubChartProps) => {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState<number | null>(null);
  const count = buckets.length;
  const previous = series.previous.slice(0, count);
  const max = niceMax([...series.current, ...previous]);
  const current = chartPaths(series.current, max, width, HEIGHT);
  const before = chartPaths(previous, max, width, HEIGHT);
  const ticks = axisTicks(buckets, interval, 2);
  const first = ticks[0];
  const last = buckets.length > 1 ? axisTicks([buckets[count - 1]], interval, 1)[0] : null;

  const scrub = (event: GestureResponderEvent) => {
    if (width === 0) return;
    const next = hoverIndexAt(event.nativeEvent.locationX / width, count);
    if (next !== index) {
      haptics.selection();
      setIndex(next);
      onScrub(next);
    }
  };
  const release = () => {
    setIndex(null);
    onScrub(null);
  };

  const value = index === null ? null : series.current[index];
  const x = index === null ? 0 : pointFraction(index, count) * width;
  const y = value === null || value === undefined ? null : HEIGHT - (value / max) * HEIGHT;

  return (
    <View>
      <View
        testID="admin-traffic-chart"
        accessible
        accessibilityLabel={`${label} chart. Press and drag to read each point.`}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={scrub}
        onResponderMove={scrub}
        onResponderRelease={release}
        onResponderTerminate={release}
        style={{ height: HEIGHT }}
      >
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            <Path d={current.area} fill={theme.tint} fillOpacity={0.1} />
            <Path
              d={before.line}
              fill="none"
              stroke={theme.tertiaryLabel}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <Path
              d={current.line}
              fill="none"
              stroke={theme.tint}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {index !== null && (
              <Path d={`M${x} 0 V${HEIGHT}`} stroke={theme.secondaryLabel} strokeWidth={1} />
            )}
          </Svg>
        )}
        {index !== null && y !== null && (
          <View
            pointerEvents="none"
            className="absolute size-3 rounded-full border-2"
            style={{
              left: x - 6,
              top: y - 6,
              backgroundColor: theme.tint,
              borderColor: theme.card,
            }}
          />
        )}
      </View>
      <View className="mt-1.5 flex-row justify-between">
        <Text variant="caption2" tone="secondary">
          {first?.label ?? ''}
        </Text>
        <Text variant="caption2" tone="secondary">
          {last?.label ?? ''}
        </Text>
      </View>
    </View>
  );
};
