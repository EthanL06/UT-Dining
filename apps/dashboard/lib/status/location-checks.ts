import {
  isClosingHhmm,
  isHhmm,
  isOpenAt,
  type MealTime,
  type ServiceHours,
  toMinutes,
  WEEKDAYS,
} from '@ut-dining/core';

export interface CheckedLocation {
  id: string;
  name: string | null;
  has_menus: boolean | null;
  force_close: boolean;
  regular_service_hours: unknown;
  meal_times: unknown[];
}

export const isOpenNow = (location: CheckedLocation, day: string, time: number) =>
  !location.force_close &&
  isOpenAt(location.regular_service_hours as ServiceHours, day as (typeof WEEKDAYS)[number], time);

export const getHourProblems = (location: CheckedLocation): string[] => {
  const hours = location.regular_service_hours as ServiceHours | null;
  const problems: string[] = [];

  const storedRanges = (day: (typeof WEEKDAYS)[number]): { open: unknown; close: unknown }[] => {
    const schedule = hours?.[day];
    if (!schedule || schedule.isClosed || !Array.isArray(schedule.timeRanges)) return [];
    return schedule.timeRanges;
  };

  const openDays = WEEKDAYS.filter((day) => storedRanges(day).length > 0);
  if (openDays.length === 0) problems.push('No open hours on any day');

  for (const day of WEEKDAYS) {
    const name = `${day[0].toUpperCase()}${day.slice(1)}`;
    for (const { open, close } of storedRanges(day)) {
      if (!isHhmm(open) || !isClosingHhmm(close)) {
        problems.push(`Hours on ${name} are not valid times`);
      } else if (toMinutes(close) <= toMinutes(open)) {
        problems.push(`Closes before it opens on ${name}`);
      }
    }
  }

  if (location.has_menus && (location.meal_times as MealTime[] | null)?.length === 0) {
    problems.push('Has menus but no meal times');
  }

  return problems;
};
