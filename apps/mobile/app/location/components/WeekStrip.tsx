import { daysBetweenDateKeys } from '@ut-dining/core';
import { memo, useCallback, useMemo } from 'react';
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

const WeekStrip = memo(({ locationId, selectedDate, onDateChange }: WeekStripProps) => {
  const today = getTodayInCentralTime();
  const calendar = useMenuCalendar();
  const baseStrip = useMemo(
    () =>
      menuStripDays({
        today,
        selectedDate: today,
        calendar,
        locationId,
        daysBack: MENU_STRIP_DAYS_BACK,
      }),
    [today, calendar, locationId],
  );
  const inBase =
    baseStrip.dates.length > 0 &&
    selectedDate >= baseStrip.dates[0] &&
    selectedDate <= baseStrip.dates[baseStrip.dates.length - 1];
  const strip = useMemo(
    () =>
      inBase
        ? baseStrip
        : menuStripDays({
            today,
            selectedDate,
            calendar,
            locationId,
            daysBack: MENU_STRIP_DAYS_BACK,
          }),
    [inBase, baseStrip, today, selectedDate, calendar, locationId],
  );
  const dayTestID = useCallback(
    (date: string) => `menu-day-${daysBetweenDateKeys(today, date)}`,
    [today],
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
      dayTestID={dayTestID}
      mutedDates={strip.muted}
      scrollable
      bleed={16}
    />
  );
});

export default WeekStrip;
