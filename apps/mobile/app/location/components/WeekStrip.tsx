import { DayStrip } from '~/components/DayStrip';
import { formatDateForDisplay, getTodayInCentralTime } from '~/utils/date';
import { MENU_DAY_OFFSETS, menuDays } from '~/utils/menuDays';

interface WeekStripProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
}

const WeekStrip = ({ selectedDate, onDateChange }: WeekStripProps) => {
  const today = getTodayInCentralTime();
  const dates = menuDays(today);
  const offsets = new Map(dates.map((date, index) => [date, MENU_DAY_OFFSETS[index]]));

  return (
    <DayStrip
      dates={dates}
      selectedDate={selectedDate}
      today={today}
      onDateChange={onDateChange}
      label={formatDateForDisplay(selectedDate)}
      labelTestID="selected-date"
      dayTestID={(date) => `menu-day-${offsets.get(date)}`}
    />
  );
};

export default WeekStrip;
