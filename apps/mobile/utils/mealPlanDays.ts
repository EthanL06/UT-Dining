import { addDaysToDateKey } from '@ut-dining/core';

export const PLAN_RANGE_STEP = 21;

export const planStripDates = (
  today: string,
  range: { before: number; after: number },
  include: readonly string[],
) => {
  const fromRange = addDaysToDateKey(today, -range.before);
  const toRange = addDaysToDateKey(today, range.after);
  const first = [fromRange, ...include].sort()[0];
  const last = [toRange, ...include].sort().at(-1) ?? toRange;
  const dates: string[] = [];
  for (let day = first; day <= last; day = addDaysToDateKey(day, 1)) {
    dates.push(day);
  }
  return dates;
};
