import { hourLabel, type PopularHour, usualLabel, WEEKDAYS } from '@ut-dining/core';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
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
  const hours = days[day] ?? [];
  const inRange = hours.some((item) => item.hour === currentHour);
  const [picked, setPicked] = useState<number | null>(null);
  const busiest = hours.reduce<PopularHour | null>(
    (best, item) => (best === null || item.value > best.value ? item : best),
    null,
  );
  const shownHour = picked ?? (day === today && inRange ? currentHour : (busiest?.hour ?? null));
  const shown = hours.find((item) => item.hour === shownHour) ?? null;
  const ticks = [hours[0], hours[Math.floor(hours.length / 2)], hours.at(-1)].filter(
    (item): item is PopularHour => item !== undefined,
  );

  return (
    <View className="gap-y-3">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4">
        <View className="flex-row gap-x-1.5 px-4" accessibilityRole="radiogroup">
          {DAY_NAMES.map((name, index) => (
            <Chip
              key={name}
              testID={`crowd-day-${index}`}
              label={name}
              size="xs"
              role="radio"
              surface="fill"
              selected={index === day}
              onPress={() => {
                setDay(index);
                setPicked(null);
              }}
            />
          ))}
        </View>
      </ScrollView>

      <Text variant="subheadline" tone="secondary" testID="crowd-hour-label">
        {shown && (
          <>
            <Text variant="subheadline" emphasized>
              {hourLabel(shown.hour)}
            </Text>
            {` · ${usualLabel(shown.value)}`}
          </>
        )}
      </Text>

      <View
        className="flex-row items-end gap-x-[3px]"
        style={{ height: CHART_HEIGHT, borderBottomWidth: 1, borderColor: theme.separator }}
      >
        {hours.map((item) => {
          const isNow = day === today && item.hour === currentHour;
          const isShown = item.hour === shownHour;
          return (
            <Pressable
              key={item.hour}
              accessibilityRole="button"
              accessibilityLabel={`${hourLabel(item.hour)}, ${usualLabel(item.value)}`}
              accessibilityState={{ selected: isShown }}
              className="h-full flex-1 justify-end"
              onPress={() => {
                haptics.selection();
                setPicked(item.hour);
              }}
            >
              <View
                className="rounded-t-[3px]"
                style={{
                  height: Math.max(3, Math.round(item.value * (CHART_HEIGHT - 4))),
                  backgroundColor: isNow || isShown ? theme.tint : theme.tintSoft,
                }}
              />
            </Pressable>
          );
        })}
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
