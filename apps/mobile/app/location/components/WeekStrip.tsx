import { daysBetweenDateKeys } from '@ut-dining/core';
import { useMemo } from 'react';
import { DayStrip } from '~/components/DayStrip';
import { PressableScale } from '~/components/ui/PressableScale';
import { Text } from '~/components/ui/Text';
import { useMenuCalendar } from '~/hooks/useMenuCalendar';
import { formatDateForDisplay, getTodayInCentralTime } from '~/utils/date';
import { haptics } from '~/utils/haptics';
import { MENU_STRIP_DAYS_BACK, menuStripDays } from '~/utils/menuDays';
import { useTheme } from '~/utils/theme';

interface WeekStripProps {
  locationId: string | null;
  selectedDate: string;
  onDateChange: (date: string) => void;
}

const WeekStrip = ({ locationId, selectedDate, onDateChange }: WeekStripProps) => {
  const theme = useTheme();
  const today = getTodayInCentralTime();
  const calendar = useMenuCalendar();
  const strip = useMemo(
    () =>
      menuStripDays({
        today,
        selectedDate,
        calendar,
        locationId,
        daysBack: MENU_STRIP_DAYS_BACK,
      }),
    [today, selectedDate, calendar, locationId],
  );

  return (
    <DayStrip
      dates={strip.dates}
      selectedDate={selectedDate}
      today={today}
      onDateChange={onDateChange}
      label={formatDateForDisplay}
      labelTestID="selected-date"
      labelAccessory={
        selectedDate !== today && (
          <PressableScale
            testID="menu-today"
            accessibilityRole="button"
            accessibilityLabel="Go to today's menu"
            hitSlop={8}
            onPress={() => {
              haptics.selection();
              onDateChange(today);
            }}
            className="h-8 justify-center rounded-full px-3"
            style={{ backgroundColor: theme.card }}
          >
            <Text variant="footnote" emphasized tone="tint">
              Today
            </Text>
          </PressableScale>
        )
      }
      dayTestID={(date) => `menu-day-${daysBetweenDateKeys(today, date)}`}
      mutedDates={strip.muted}
      scrollable
      bleed={16}
    />
  );
};

export default WeekStrip;
