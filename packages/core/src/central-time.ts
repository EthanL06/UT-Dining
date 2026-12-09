import type { Hhmm, Weekday } from './hours.ts';

export const CENTRAL_TIME_ZONE = 'America/Chicago';

export interface ZonedNow {
  date: string;
  day: Weekday;
  time: Hhmm;
}

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: CENTRAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  weekday: 'long',
});

export const toCentralTime = (instant: Date = new Date()): ZonedNow => {
  let year = '';
  let month = '';
  let day = '';
  let hour = 0;
  let minute = 0;
  let weekday = '';
  for (const part of formatter.formatToParts(instant)) {
    switch (part.type) {
      case 'year':
        year = part.value;
        break;
      case 'month':
        month = part.value;
        break;
      case 'day':
        day = part.value;
        break;
      case 'hour':
        hour = Number(part.value);
        break;
      case 'minute':
        minute = Number(part.value);
        break;
      case 'weekday':
        weekday = part.value.toLowerCase();
        break;
    }
  }
  return {
    date: `${year}-${month}-${day}`,
    day: weekday as Weekday,
    time: hour * 100 + minute,
  };
};

const DAY_MS = 86_400_000;

export const formatCentral = (
  instant: Date | string | number,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' },
): string => new Date(instant).toLocaleString('en-US', { ...options, timeZone: CENTRAL_TIME_ZONE });

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();

export const formatCentralDateKey = (
  dateKey: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const cacheKey = JSON.stringify(options);
  let formatter = dateKeyFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: CENTRAL_TIME_ZONE });
    dateKeyFormatters.set(cacheKey, formatter);
  }
  return formatter.format(new Date(`${dateKey}T12:00:00Z`));
};

export const daysBetweenDateKeys = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

export const addDaysToDateKey = (dateKey: string, days: number): string =>
  new Date(Date.parse(`${dateKey}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const wallClockAsUtc = (date: string, time: Hhmm): number => {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day, Math.floor(time / 100), time % 100);
};

export const centralDateTimeToInstant = (date: string, time: Hhmm): Date => {
  const wanted = wallClockAsUtc(date, time);
  let instant = wanted;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const central = toCentralTime(new Date(instant));
    instant += wanted - wallClockAsUtc(central.date, central.time);
  }
  return new Date(instant);
};
