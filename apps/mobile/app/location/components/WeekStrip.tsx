import { daysBetweenDateKeys } from '@ut-dining/core';
import { useMemo } from 'react';
import { DayStrip } from '~/components/DayStrip';
import { Chip } from '~/components/ui/Chip';
import { useMenuCalendar } from '~/hooks/useMenuCalendar';
import { formatDateForDisplay, getTodayInCentralTime } from '~/utils/date';
import { MENU_STRIP_DAYS_BACK, menuStripDays } from '~/utils/menuDays';

interface WeekStripProps {
  locationId: string | null;
  selectedDate: string;
  onDateChange: (date: string) => void;
}

const WeekStrip = ({ locationId, selectedDate, onDateChange }: WeekStripProps) => {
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
          <Chip
            testID="menu-today"
            label="Today"
            size="xs"
            surface="card"
            accessibilityLabel="Go to today's menu"
            hitSlop={8}
            onPress={() => onDateChange(today)}
          />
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
