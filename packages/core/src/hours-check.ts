import {
  isClosingHhmm,
  isHhmm,
  isTimeRange,
  type MealTime,
  type ServiceHours,
  WEEKDAYS,
} from './hours.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isWeekday = (key: string) => (WEEKDAYS as readonly string[]).includes(key);

const rangeProblems = (label: string, ranges: unknown[]): string[] => {
  const problems = ranges.flatMap((range, index) =>
    isTimeRange(range)
      ? []
      : [`${label} range ${index + 1} needs an open and a later close time from 0000 to 2400`],
  );
  if (problems.length > 0) return problems;
  const sorted = [...(ranges as { open: number; close: number }[])].sort((a, b) => a.open - b.open);
  for (let index = 1; index < sorted.length; index++) {
    if (sorted[index].open < sorted[index - 1].close) return [`${label} has overlapping ranges`];
  }
  return [];
};

const dayProblems = (day: string, value: unknown): string[] => {
  if (value === null || value === undefined) return [];
  if (!isRecord(value)) return [`${day} is not a schedule`];
  const problems: string[] = [];
  if (value.isClosed !== undefined && typeof value.isClosed !== 'boolean') {
    problems.push(`${day} isClosed must be true or false`);
  }
  if (!Array.isArray(value.timeRanges)) return [...problems, `${day} timeRanges must be a list`];
  return [...problems, ...rangeProblems(day, value.timeRanges)];
};

export const checkServiceHours = (value: unknown): string[] => {
  if (!isRecord(value)) return ['Hours must have one entry per weekday'];
  const unknown = Object.keys(value).filter((key) => !isWeekday(key));
  return [
    ...unknown.map((key) => `${key} is not a weekday`),
    ...WEEKDAYS.flatMap((day) => dayProblems(day, value[day])),
  ];
};

export const checkMealTimes = (value: unknown): string[] => {
  if (!Array.isArray(value)) return ['Meal times must be a list'];
  return value.flatMap((meal, index) => {
    const label = `Meal ${index + 1}`;
    if (!isRecord(meal)) return [`${label} is not a meal time`];
    const problems: string[] = [];
    if (typeof meal.name !== 'string' || !meal.name.trim()) problems.push(`${label} needs a name`);
    if (
      !isHhmm(meal.start_time) ||
      !isClosingHhmm(meal.end_time) ||
      meal.end_time <= meal.start_time
    ) {
      problems.push(`${label} needs a start and a later end time from 0000 to 2400`);
    }
    return problems;
  });
};

const assertValid = (what: string, problems: string[]) => {
  if (problems.length > 0) throw new Error(`Invalid ${what}: ${problems.join('; ')}`);
};

export const assertServiceHours = (value: unknown): ServiceHours => {
  assertValid('hours', checkServiceHours(value));
  return value as ServiceHours;
};

export const assertMealTimes = (value: unknown): MealTime[] => {
  assertValid('meal times', checkMealTimes(value));
  return value as MealTime[];
};
