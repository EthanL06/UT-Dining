import {
  daysBetweenDateKeys,
  formatCentral,
  minutesUntilClose,
  minutesUntilOpen,
  type PlaceHoursInput,
  toCentralTime,
} from '@ut-dining/core';
import { formatTimeFromNumber } from './time';

export type ClosingActivityProps = {
  name: string;
  startedAt: number;
  closesAt: number;
  closesLabel: string;
  opensLabel: string;
};

export type ClosingActivityPlan =
  | { kind: 'trackable'; props: ClosingActivityProps; closesAt: Date }
  | { kind: 'closed' };

const MINUTE_MS = 60_000;

const opensLabel = (place: PlaceHoursInput, closesAt: Date): string => {
  const atClose = toCentralTime(closesAt);
  const minutes = minutesUntilOpen(place, atClose);
  if (minutes === null) return '';
  const opensAt = new Date(closesAt.getTime() + minutes * MINUTE_MS);
  const atOpen = toCentralTime(opensAt);
  const time = formatTimeFromNumber(atOpen.time);
  if (daysBetweenDateKeys(atClose.date, atOpen.date) <= 1) return `Opens ${time}`;
  return `Opens ${formatCentral(opensAt, { weekday: 'short' })} ${time}`;
};

export const planClosingActivity = (
  place: PlaceHoursInput,
  name: string,
  now: Date,
): ClosingActivityPlan => {
  const zoned = toCentralTime(now);
  const minutes = minutesUntilClose(place, zoned);
  if (minutes === null || minutes <= 0) return { kind: 'closed' };
  const minuteStart = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS;
  const closesAt = new Date(minuteStart + minutes * MINUTE_MS);
  return {
    kind: 'trackable',
    closesAt,
    props: {
      name,
      startedAt: now.getTime(),
      closesAt: closesAt.getTime(),
      closesLabel: `Closes ${formatTimeFromNumber(toCentralTime(closesAt).time)}`,
      opensLabel: opensLabel(place, closesAt),
    },
  };
};

export const isTrackingPlace = (
  tracked: { location: string; closesAt: number } | null,
  location: string,
  now: Date,
): boolean => tracked !== null && tracked.location === location && tracked.closesAt > now.getTime();

export type ClosingButton = 'hidden' | 'start' | 'stop';

export const closingButton = (
  supported: boolean,
  plan: ClosingActivityPlan['kind'],
  tracking: boolean,
): ClosingButton => {
  if (!supported) return 'hidden';
  if (tracking) return 'stop';
  return plan === 'trackable' ? 'start' : 'hidden';
};

export const qaClosingActivityProps = (
  name: string,
  now: Date,
  minutes: number,
): ClosingActivityProps => {
  const closesAt = new Date(now.getTime() + minutes * MINUTE_MS);
  return {
    name,
    startedAt: now.getTime(),
    closesAt: closesAt.getTime(),
    closesLabel: `Closes ${formatTimeFromNumber(toCentralTime(closesAt).time)}`,
    opensLabel: 'Opens 07:00 AM',
  };
};
