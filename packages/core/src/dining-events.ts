import {
  addDaysToDateKey,
  centralDateTimeToInstant,
  daysBetweenDateKeys,
  formatCentralDateKey,
  toCentralTime,
} from './central-time.ts';
import type { Hhmm } from './hours.ts';
import { formatClock } from './place-status.ts';

export interface DiningEventRow {
  slug: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  location_text: string | null;
  location_ids: readonly string[];
  image_url: string | null;
  image_alt: string | null;
  source_url: string;
  calendar_url: string | null;
}

export type EventTimes = { kind: 'all-day' } | { kind: 'timed'; start: Hhmm; end: Hhmm };

export interface EventOccurrence {
  key: string;
  event: DiningEventRow;
  date: string;
  times: EventTimes;
  startsAt: number;
  endsAt: number;
}

const MAX_DAYS = 31;

const at = (date: string, time: Hhmm) => centralDateTimeToInstant(date, time).getTime();

const occurrencesOf = (event: DiningEventRow): EventOccurrence[] => {
  const startsAt = Date.parse(event.starts_at);
  const endsAt = Date.parse(event.ends_at);
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt < startsAt) return [];
  const start = toCentralTime(new Date(startsAt));
  const end = toCentralTime(new Date(endsAt));
  const span = daysBetweenDateKeys(start.date, end.date);
  const crossesMidnightOnly = span === 1 && end.time <= 600 && !event.all_day;
  if (span <= 0 || crossesMidnightOnly) {
    return [
      {
        key: `${event.slug}:${start.date}`,
        event,
        date: start.date,
        times: event.all_day
          ? { kind: 'all-day' }
          : { kind: 'timed', start: start.time, end: end.time },
        startsAt,
        endsAt,
      },
    ];
  }
  const days = Math.min(span, MAX_DAYS);
  const timed = !event.all_day && start.time !== 0 && end.time > start.time;
  return Array.from({ length: days + 1 }, (_, index) => {
    const date = addDaysToDateKey(start.date, index);
    return timed
      ? {
          key: `${event.slug}:${date}`,
          event,
          date,
          times: { kind: 'timed' as const, start: start.time, end: end.time },
          startsAt: at(date, start.time),
          endsAt: at(date, end.time),
        }
      : {
          key: `${event.slug}:${date}`,
          event,
          date,
          times: { kind: 'all-day' as const },
          startsAt: index === 0 ? startsAt : at(date, 0),
          endsAt: index === days ? endsAt : at(addDaysToDateKey(date, 1), 0),
        };
  });
};

export const upcomingEventOccurrences = (
  events: readonly DiningEventRow[],
  now: Date = new Date(),
): EventOccurrence[] => {
  const today = toCentralTime(now).date;
  const instant = now.getTime();
  return events
    .flatMap(occurrencesOf)
    .filter((item) => item.endsAt > instant)
    .map((item) => (item.date < today ? { ...item, date: today } : item))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.startsAt - b.startsAt ||
        a.event.title.localeCompare(b.event.title),
    );
};

export const eventAnchor = (key: string): string => key.replace(':', '-');

export const isEventLive = (item: EventOccurrence, now: Date = new Date()): boolean =>
  item.startsAt <= now.getTime() && now.getTime() < item.endsAt;

const displayEnd = (end: Hhmm): Hhmm => (end === 2359 ? 0 : end);

export const formatEventTimes = (times: EventTimes): string =>
  times.kind === 'all-day'
    ? 'All Day'
    : `${formatClock(times.start)} to ${formatClock(displayEnd(times.end))}`;

export const formatEventStatus = (item: EventOccurrence, now: Date = new Date()): string => {
  if (item.times.kind === 'all-day') return 'All Day';
  if (isEventLive(item, now)) return `Now until ${formatClock(displayEnd(item.times.end))}`;
  return formatEventTimes(item.times);
};

const meridiem = (time: Hhmm): 'AM' | 'PM' => (Math.floor(time / 100) >= 12 ? 'PM' : 'AM');

export const formatEventRange = (times: EventTimes): string => {
  if (times.kind === 'all-day') return 'All Day';
  const end = displayEnd(times.end);
  const start = formatClock(times.start);
  return meridiem(times.start) === meridiem(end)
    ? `${start.slice(0, -3)} – ${formatClock(end)}`
    : `${start} – ${formatClock(end)}`;
};

export const formatEventEyebrow = (item: EventOccurrence, now: Date = new Date()): string => {
  if (item.times.kind === 'timed' && isEventLive(item, now)) {
    return `Now · Until ${formatClock(displayEnd(item.times.end))}`;
  }
  return formatEventRange(item.times);
};

const EVENING: Hhmm = 1700;

export const formatEventToday = (
  item: EventOccurrence,
  now: Date = new Date(),
  { showEnd }: { showEnd: boolean } = { showEnd: false },
): string => {
  if (item.times.kind === 'all-day') return 'All Day';
  if (isEventLive(item, now)) return formatEventStatus(item, now);
  const day = item.times.start >= EVENING ? 'Tonight' : 'Today';
  return `${day} · ${showEnd ? formatEventTimes(item.times) : formatClock(item.times.start)}`;
};

export const eventDayLabel = (date: string, today: string): string => {
  const days = daysBetweenDateKeys(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return formatCentralDateKey(date, { weekday: 'long', month: 'short', day: 'numeric' });
};

export interface EventDayGroup {
  date: string;
  label: string;
  weekday: string;
  day: string;
  items: EventOccurrence[];
}

export const groupEventsByDay = (
  items: readonly EventOccurrence[],
  today: string,
): EventDayGroup[] => {
  const groups: EventDayGroup[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.date === item.date) {
      last.items.push(item);
      continue;
    }
    groups.push({
      date: item.date,
      label: eventDayLabel(item.date, today),
      weekday: formatCentralDateKey(item.date, { weekday: 'short' }).toUpperCase(),
      day: formatCentralDateKey(item.date, { day: 'numeric' }),
      items: [item],
    });
  }
  return groups;
};

export const eventsOnDate = (
  items: readonly EventOccurrence[],
  date: string,
  locationId?: string | null,
): EventOccurrence[] =>
  items.filter(
    (item) =>
      item.date === date && (locationId == null || item.event.location_ids.includes(locationId)),
  );

const stripParentheses = (value: string) => {
  let depth = 0;
  let result = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    else if (char === ')' && depth > 0) {
      depth -= 1;
      result += ' ';
    } else if (depth === 0) result += char;
  }
  return result;
};

const normalizePlace = (value: string) =>
  stripParentheses(value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9', ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const matchEventLocations = (
  text: string | null,
  locations: readonly { id: string; name: string }[],
): string[] => {
  if (!text) return [];
  const haystack = ` ${normalizePlace(text).replace(/,/g, ' ')} `;
  return locations
    .map((location) => {
      const name = normalizePlace(location.name);
      const short = name.endsWith(' dining') ? name.slice(0, -' dining'.length) : null;
      const found = [name, short]
        .filter((candidate): candidate is string => !!candidate)
        .map((candidate) => haystack.indexOf(` ${candidate} `))
        .filter((index) => index >= 0);
      return { id: location.id, at: found.length > 0 ? Math.min(...found) : -1 };
    })
    .filter((match) => match.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((match) => match.id);
};
