import { barIndexAt, hourLabel, type PopularHour, usualLabel, WEEKDAYS } from '@ut-dining/core';
import { useState } from 'react';
import { type AccessibilityActionEvent, type GestureResponderEvent, View } from 'react-native';
import { SegmentedControl } from '~/components/ui/SegmentedControl';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const CHART_HEIGHT = 120;
const CALLOUT_WIDTH = 76;
const DAYS = WEEKDAYS.map((day, index) => ({
  id: String(index),
  title: `${day.slice(0, 1).toUpperCase()}${day.slice(1, 3)}`,
}));
const TICK_HOURS = [6, 12, 18, 23];

export const PopularTimesChart = ({
  days,
  today,
  currentHour,
}: {
  days: PopularHour[][];
  today: number;
  currentHour: number;
}) => {
  const theme = useTheme();
  const [day, setDay] = useState(today);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const hours = days[day] ?? [];
  const nowHour =
    day === today && hours.some((item) => item.hour === currentHour) ? currentHour : null;
  const busiest = hours.reduce<PopularHour | null>(
    (best, item) => (best === null || item.value > best.value ? item : best),
    null,
  );
  const shownHour = picked ?? nowHour ?? busiest?.hour ?? null;
  const shownIndex = hours.findIndex((item) => item.hour === shownHour);
  const shown = hours[shownIndex] ?? null;
  const slot = hours.length > 0 ? width / hours.length : 0;
  const calloutLeft = Math.max(
    0,
    Math.min(width - CALLOUT_WIDTH, (shownIndex + 0.5) * slot - CALLOUT_WIDTH / 2),
  );

  const pick = (index: number | null) => {
    const next = index === null ? undefined : hours[index];
    if (!next || next.hour === shownHour) return;
    haptics.selection();
    setPicked(next.hour);
  };
  const scrub = (event: GestureResponderEvent) =>
    pick(barIndexAt(event.nativeEvent.locationX, width, hours.length));
  const step = (event: AccessibilityActionEvent) =>
    pick(
      Math.max(
        0,
        Math.min(
          hours.length - 1,
          shownIndex + (event.nativeEvent.actionName === 'increment' ? 1 : -1),
        ),
      ),
    );

  return (
    <View className="gap-y-4">
      <View className="flex-row">
        <SegmentedControl
          testID="crowd-days"
          items={DAYS}
          selectedId={String(day)}
          onSelect={(id) => {
            haptics.selection();
            setDay(Number(id));
            setPicked(null);
          }}
        />
      </View>

      <View>
        <View className="h-[28px]" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {shown && width > 0 && (
            <View
              testID="crowd-hour-label"
              className="absolute h-[24px] items-center justify-center rounded-full"
              style={{ left: calloutLeft, width: CALLOUT_WIDTH, backgroundColor: theme.tint }}
            >
              <Text variant="caption" emphasized color={theme.onTint}>
                {shown.hour === nowHour ? 'Now' : hourLabel(shown.hour)}
              </Text>
            </View>
          )}
        </View>

        <View
          testID="crowd-chart"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Popular times"
          accessibilityValue={{
            text: shown ? `${hourLabel(shown.hour)}, ${usualLabel(shown.value)}` : '',
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={step}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={scrub}
          onResponderMove={scrub}
          style={{ height: CHART_HEIGHT, borderBottomWidth: 1, borderColor: theme.separator }}
        >
          <View pointerEvents="none" className="flex-1 flex-row items-end gap-x-[3px]">
            {hours.map((item) => {
              const isShown = item.hour === shownHour;
              const isNow = item.hour === nowHour;
              return (
                <View
                  key={item.hour}
                  className="flex-1 rounded-t-[4px]"
                  style={{
                    height: Math.max(4, Math.round(item.value * (CHART_HEIGHT - 6))),
                    backgroundColor: isShown ? theme.tint : isNow ? theme.tint : theme.tintSoft,
                    opacity: isShown ? 1 : isNow ? 0.45 : 1,
                  }}
                />
              );
            })}
          </View>
        </View>

        <View className="mt-1.5 h-[16px]">
          {width > 0 &&
            TICK_HOURS.map((hour) => {
              const index = hours.findIndex((item) => item.hour === hour);
              if (index === -1) return null;
              const center = (index + 0.5) * slot;
              const isLast = index === hours.length - 1;
              return (
                <Text
                  key={hour}
                  variant="caption2"
                  tone="secondary"
                  className="absolute"
                  style={isLast ? { right: 0 } : { left: index === 0 ? 0 : center - 20 }}
                >
                  {hourLabel(hour).replace(':00', '')}
                </Text>
              );
            })}
        </View>
      </View>
    </View>
  );
};
