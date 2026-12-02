import { daysBetweenDateKeys } from '@ut-dining/core';
import { useMemo, useState } from 'react';
import { DayStrip } from '~/components/DayStrip';
import { useMenuCalendarStore } from '~/store/useMenuCalendarStore';
import { formatDateForDisplay, getTodayInCentralTime } from '~/utils/date';
import { MENU_STRIP_STEP, menuStripDays } from '~/utils/menuDays';

interface WeekStripProps {
  locationId: string | null;
  selectedDate: string;
  onDateChange: (date: string) => void;
}

const WeekStrip = ({ locationId, selectedDate, onDateChange }: WeekStripProps) => {
  const today = getTodayInCentralTime();
  const calendar = useMenuCalendarStore((state) => state.calendar);
  const [daysBack, setDaysBack] = useState(MENU_STRIP_STEP);
  const strip = useMemo(
    () => menuStripDays({ today, selectedDate, calendar, locationId, daysBack }),
    [today, selectedDate, calendar, locationId, daysBack],
  );

  return (
    <DayStrip
      dates={strip.dates}
      selectedDate={selectedDate}
      today={today}
      onDateChange={onDateChange}
      label={formatDateForDisplay}
      labelTestID="selected-date"
      dayTestID={(date) => `menu-day-${daysBetweenDateKeys(today, date)}`}
      mutedDates={strip.muted}
      scrollable
      bleed={16}
      onReachStart={
        strip.hasEarlier ? () => setDaysBack((current) => current + MENU_STRIP_STEP) : undefined
      }
    />
  );
};

export default WeekStrip;
