export type Hhmm = number;

export interface TimeRange {
  open: Hhmm;
  close: Hhmm;
}

export interface DaySchedule {
  timeRanges: TimeRange[];
  isClosed: boolean;
}

export const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAYS_FROM_MONDAY: readonly Weekday[] = [...WEEKDAYS.slice(1), 'sunday'];

export type ServiceHours = Record<Weekday, DaySchedule>;

export interface MealTime {
  name: string;
  start_time: Hhmm;
  end_time: Hhmm;
}

export const isHhmm = (value: unknown): value is Hhmm =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= 2359 &&
  value % 100 <= 59;

export const END_OF_DAY: Hhmm = 2400;

export const isClosingHhmm = (value: unknown): value is Hhmm =>
  isHhmm(value) || value === END_OF_DAY;

export const isTimeRange = (value: unknown): value is TimeRange =>
  typeof value === 'object' &&
  value !== null &&
  isHhmm((value as TimeRange).open) &&
  isClosingHhmm((value as TimeRange).close) &&
  (value as TimeRange).close > (value as TimeRange).open;

export const toMinutes = (time: Hhmm): number => Math.floor(time / 100) * 60 + (time % 100);

export const formatHhmm = (time: Hhmm): string => {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

export const getOpenRanges = (
  hours: Partial<Record<Weekday, Partial<DaySchedule>>> | null | undefined,
  day: Weekday,
): TimeRange[] | null => {
  const schedule = hours?.[day];
  if (!schedule || schedule.isClosed || !Array.isArray(schedule.timeRanges)) return null;
  const stored: unknown[] = schedule.timeRanges;
  const valid = stored.filter(isTimeRange);
  if (valid.length === 0) return null;
  return valid.length === stored.length ? schedule.timeRanges : valid;
};

export const isWithinRanges = (ranges: TimeRange[] | null, time: Hhmm): boolean => {
  if (!ranges) return false;
  const now = toMinutes(time);
  return ranges.some((range) => now >= toMinutes(range.open) && now < toMinutes(range.close));
};

export const isOpenAt = (
  hours: Parameters<typeof getOpenRanges>[0],
  day: Weekday,
  time: Hhmm,
): boolean => isWithinRanges(getOpenRanges(hours, day), time);

const nextWeekday = (day: Weekday): Weekday =>
  WEEKDAYS[(WEEKDAYS.indexOf(day) + 1) % WEEKDAYS.length];

export const runsPastMidnight = (range: TimeRange): boolean =>
  range.close >= 2359 && range.open > 0;

export const closingTime = (
  hours: Parameters<typeof getOpenRanges>[0],
  day: Weekday,
  range: TimeRange,
): Hhmm => {
  if (range.close < 2359) return range.close;
  const carryOver = getOpenRanges(hours, nextWeekday(day))?.find((entry) => entry.open === 0);
  return carryOver && carryOver.close < 2359 ? carryOver.close : range.close;
};

export interface NextOpening {
  day: Weekday;
  daysFromNow: number;
  open: Hhmm;
}

export const getNextOpening = (
  hours: Parameters<typeof getOpenRanges>[0],
  day: Weekday,
  time: Hhmm,
): NextOpening | null => {
  const later = getOpenRanges(hours, day)
    ?.filter((range) => toMinutes(range.open) > toMinutes(time))
    .sort((a, b) => a.open - b.open)[0];
  if (later) return { day, daysFromNow: 0, open: later.open };

  const start = WEEKDAYS.indexOf(day);
  for (let offset = 1; offset <= 6; offset++) {
    const next = WEEKDAYS[(start + offset) % 7];
    const ranges = getOpenRanges(hours, next);
    if (ranges) return { day: next, daysFromNow: offset, open: ranges[0].open };
  }
  return null;
};
