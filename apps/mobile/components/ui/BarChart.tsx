import { barIndexAt } from '@ut-dining/core';
import { useRef, useState } from 'react';
import {
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type GestureResponderEvent,
  View,
  type ViewStyle,
} from 'react-native';
import { haptics } from '~/utils/haptics';

export type ChartBar = {
  key: string | number;
  fraction: number;
  color: string;
  opacity?: number;
};

export const BarChart = ({
  bars,
  height,
  minBarHeight = 4,
  topInset = 0,
  onScrub,
  onScrubEnd,
  testID,
  accessibilityLabel,
  accessibilityValue,
  accessibilityActions,
  onAccessibilityAction,
  className,
  style,
}: {
  bars: ChartBar[];
  height: number;
  minBarHeight?: number;
  topInset?: number;
  onScrub: (index: number) => void;
  onScrubEnd?: () => void;
  testID?: string;
  accessibilityLabel: string;
  accessibilityValue?: { text: string };
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  className?: string;
  style?: ViewStyle;
}) => {
  const [width, setWidth] = useState(0);
  const last = useRef<number | null>(null);

  const scrub = (event: GestureResponderEvent) => {
    const index = barIndexAt(event.nativeEvent.locationX, width, bars.length);
    if (index === null || index === last.current) return;
    last.current = index;
    haptics.selection();
    onScrub(index);
  };
  const end = () => {
    last.current = null;
    onScrubEnd?.();
  };

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole={onAccessibilityAction ? 'adjustable' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={scrub}
      onResponderMove={scrub}
      onResponderRelease={end}
      onResponderTerminate={end}
      className={className}
      style={[{ height }, style]}
    >
      <View pointerEvents="none" className="flex-1 flex-row items-end gap-x-[3px]">
        {bars.map((bar) => (
          <View
            key={bar.key}
            className="flex-1 rounded-t-[4px]"
            style={{
              height: Math.max(minBarHeight, Math.round(bar.fraction * (height - topInset))),
              backgroundColor: bar.color,
              opacity: bar.opacity ?? 1,
            }}
          />
        ))}
      </View>
    </View>
  );
};
