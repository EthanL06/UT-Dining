import type { ZonedNow } from './central-time.ts';
import {
  getNextOpening,
  getOpenRanges,
  type Hhmm,
  isWithinRanges,
  toMinutes,
  WEEKDAYS,
  type Weekday,
} from './hours.ts';
import type { PlaceHoursInput } from './place-status.ts';

export const COUNTDOWN_MINUTES = 60;

const DAY_MINUTES = 24 * 60;
const END_OF_DAY: Hhmm = 2359;

export type PlaceCountdown =
  | { kind: 'closes-in'; minutes: number }
  | { kind: 'opens-in'; minutes: number };

const nextWeekday = (day: Weekday): Weekday =>
  WEEKDAYS[(WEEKDAYS.indexOf(day) + 1) % WEEKDAYS.length];

const rangeEnd = (close: Hhmm) => (close >= END_OF_DAY ? DAY_MINUTES : toMinutes(close));

export const minutesUntilClose = (place: PlaceHoursInput, now: ZonedNow): number | null => {
  if (place.force_close) return null;
  const hours = place.regular_service_hours;
  const range = getOpenRanges(hours, now.day)?.find((entry) => isWithinRanges([entry], now.time));
  if (!range) return null;
  const left = rangeEnd(range.close) - toMinutes(now.time);
  if (range.close < END_OF_DAY) return left;
  const carryOver = getOpenRanges(hours, nextWeekday(now.day))?.find((entry) => entry.open === 0);
  return carryOver ? left + rangeEnd(carryOver.close) : left;
};

export const minutesUntilOpen = (place: PlaceHoursInput, now: ZonedNow): number | null => {
  if (place.force_close) return null;
  const next = getNextOpening(place.regular_service_hours, now.day, now.time);
  if (!next) return null;
  return next.daysFromNow * DAY_MINUTES + toMinutes(next.open) - toMinutes(now.time);
};

export const placeCountdown = (
  place: PlaceHoursInput,
  isOpen: boolean,
  now: ZonedNow,
): PlaceCountdown | null => {
  const minutes = isOpen ? minutesUntilClose(place, now) : minutesUntilOpen(place, now);
  if (minutes === null || minutes > COUNTDOWN_MINUTES) return null;
  return { kind: isOpen ? 'closes-in' : 'opens-in', minutes };
};

export const placeCountdownText = (countdown: PlaceCountdown): string => {
  switch (countdown.kind) {
    case 'closes-in':
      return `Closes in ${countdown.minutes} min`;
    case 'opens-in':
      return `Opens in ${countdown.minutes} min`;
  }
};
