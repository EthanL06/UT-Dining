import { barIndexAt, hourLabel, type PopularHour, usualLabel, WEEKDAYS } from '@ut-dining/core';
import { useState } from 'react';
import { type AccessibilityActionEvent, type GestureResponderEvent, View } from 'react-native';
import { Chip } from '~/components/ui/Chip';
import { Text } from '~/components/ui/Text';
import { haptics } from '~/utils/haptics';
import { useTheme } from '~/utils/theme';

const CHART_HEIGHT = 112;
const DAY_NAMES = WEEKDAYS.map((day) => `${day.slice(0, 1).toUpperCase()}${day.slice(1, 3)}`);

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
  const inRange = hours.some((item) => item.hour === currentHour);
  const busiest = hours.reduce<PopularHour | null>(
    (best, item) => (best === null || item.value > best.value ? item : best),
    null,
  );
  const shownHour = picked ?? (day === today && inRange ? currentHour : (busiest?.hour ?? null));
  const shownIndex = hours.findIndex((item) => item.hour === shownHour);
  const shown = hours[shownIndex] ?? null;
  const ticks = [hours[0], hours[Math.floor(hours.length / 2)], hours.at(-1)].filter(
    (item): item is PopularHour => item !== undefined,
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
    <View className="gap-y-3">
      <View className="flex-row gap-x-1" accessibilityRole="radiogroup">
        {DAY_NAMES.map((name, index) => (
          <Chip
            key={name}
            testID={`crowd-day-${index}`}
            label={name}
            size="xs"
            role="radio"
            surface="fill"
            grow
            selected={index === day}
            onPress={() => {
              setDay(index);
              setPicked(null);
            }}
          />
        ))}
      </View>

      <Text variant="subheadline" emphasized testID="crowd-hour-label">
        {shown ? hourLabel(shown.hour) : ''}
      </Text>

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
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={scrub}
        onResponderMove={scrub}
        style={{ height: CHART_HEIGHT, borderBottomWidth: 1, borderColor: theme.separator }}
      >
        <View pointerEvents="none" className="flex-1 flex-row items-end gap-x-[3px]">
          {hours.map((item) => (
            <View
              key={item.hour}
              className="flex-1 rounded-t-[3px]"
              style={{
                height: Math.max(3, Math.round(item.value * (CHART_HEIGHT - 4))),
                backgroundColor: item.hour === shownHour ? theme.tint : theme.tintSoft,
              }}
            />
          ))}
        </View>
      </View>

      <View className="-mt-1 flex-row justify-between">
        {ticks.map((item) => (
          <Text key={item.hour} variant="caption" tone="secondary">
            {hourLabel(item.hour)}
          </Text>
        ))}
      </View>
    </View>
  );
};
