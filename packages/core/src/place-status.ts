import type { ZonedNow } from './central-time.ts';
import {
  closingTime,
  type DaySchedule,
  getNextOpening,
  getOpenRanges,
  type Hhmm,
  isWithinRanges,
  type Weekday,
} from './hours.ts';

export const formatClock = (time: Hhmm): string => {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  const period = hours >= 12 ? 'PM' : 'AM';
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(display).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};

export interface PlaceHoursInput {
  regular_service_hours: Partial<Record<Weekday, Partial<DaySchedule>>> | null;
  force_close: boolean | null;
}

export type PlaceStatus =
  | { kind: 'open'; until: Hhmm | null }
  | { kind: 'temporarily-closed' }
  | { kind: 'opens-today'; at: Hhmm }
  | { kind: 'opens-tomorrow'; at: Hhmm }
  | { kind: 'closed-today' };

export const placeStatus = (place: PlaceHoursInput, now: ZonedNow): PlaceStatus => {
  if (place.force_close) return { kind: 'temporarily-closed' };
  const hours = place.regular_service_hours;
  const ranges = getOpenRanges(hours, now.day);
  if (isWithinRanges(ranges, now.time)) {
    const range = ranges?.find((entry) => isWithinRanges([entry], now.time));
    return { kind: 'open', until: range ? closingTime(hours, now.day, range) : null };
  }
  const next = getNextOpening(hours, now.day, now.time);
  if (next?.daysFromNow === 0) return { kind: 'opens-today', at: next.open };
  if (next?.daysFromNow === 1) return { kind: 'opens-tomorrow', at: next.open };
  return { kind: 'closed-today' };
};

export const placeStatusText = (status: PlaceStatus): { label: string; detail: string } => {
  switch (status.kind) {
    case 'open':
      return {
        label: 'Open',
        detail: status.until === null ? '' : `until ${formatClock(status.until)}`,
      };
    case 'temporarily-closed':
      return { label: 'Closed', detail: 'for now' };
    case 'opens-today':
      return { label: 'Closed', detail: `opens at ${formatClock(status.at)}` };
    case 'opens-tomorrow':
      return { label: 'Closed', detail: `opens tomorrow at ${formatClock(status.at)}` };
    case 'closed-today':
      return { label: 'Closed', detail: 'today' };
  }
};
