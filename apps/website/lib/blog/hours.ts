import {
  type DaySchedule,
  formatHhmm,
  type Hhmm,
  type MealTime,
  type ServiceHours,
  toMinutes,
  type Weekday,
} from '@ut-dining/core';

export type DiningHall = {
  name: string;
  address: string | null;
  regular_service_hours: ServiceHours | null;
  meal_times: MealTime[] | null;
  methods_of_payment: string[] | null;
};

export type Bar = { left: number; width: number };

export type HallGroup = { names: string[]; hall: DiningHall };

export const CHART_START: Hhmm = 700;
export const CHART_END: Hhmm = 2400;

export const CHART_DAYS: { key: Weekday; label: string }[] = [
  { key: 'monday', label: 'Mon' },
  { key: 'tuesday', label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday', label: 'Thu' },
  { key: 'friday', label: 'Fri' },
  { key: 'saturday', label: 'Sat' },
  { key: 'sunday', label: 'Sun' },
];

const round = (value: number) => Math.round(value * 10) / 10;

export function dayBars(
  day: DaySchedule | undefined,
  start: Hhmm = CHART_START,
  end: Hhmm = CHART_END,
): Bar[] {
  if (!day || day.isClosed) return [];
  const from = toMinutes(start);
  const to = toMinutes(end);
  const span = to - from;
  return day.timeRanges
    .map((range) => {
      const open = Math.max(toMinutes(range.open), from);
      const close = Math.min(range.close >= 2359 ? to : toMinutes(range.close), to);
      return { open, close };
    })
    .filter(({ open, close }) => close > open)
    .map(({ open, close }) => ({
      left: round(((open - from) / span) * 100),
      width: round(((close - open) / span) * 100),
    }));
}

export function formatClock(time: Hhmm) {
  return formatHhmm(time).padStart(8, '0');
}

const signature = (hall: DiningHall) =>
  JSON.stringify([
    CHART_DAYS.map(({ key }) => dayBars(hall.regular_service_hours?.[key])),
    hall.meal_times ?? [],
  ]);

export function groupHalls(halls: DiningHall[]): HallGroup[] {
  const groups = new Map<string, HallGroup>();
  for (const hall of halls) {
    const key = signature(hall);
    const group = groups.get(key);
    if (group) group.names.push(hall.name);
    else groups.set(key, { names: [hall.name], hall });
  }
  return [...groups.values()];
}

export function shortHallName(name: string) {
  return name.replace(/ Dining$/, '');
}
