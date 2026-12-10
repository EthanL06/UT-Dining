import {
  type DiningEventRow,
  type EventDayGroup,
  type EventOccurrence,
  eventsOnDate,
  groupEventsByDay,
  toCentralTime,
  upcomingEventOccurrences,
} from '@ut-dining/core';
import type { Loaded } from './crowdView';

export type EventsPageView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'empty' }
  | { kind: 'ready'; groups: EventDayGroup[] };

export const eventsPageView = (
  events: Loaded<readonly DiningEventRow[]>,
  now: Date,
): EventsPageView => {
  switch (events.status) {
    case 'pending':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error' };
    case 'success': {
      const items = upcomingEventOccurrences(events.data, now);
      if (items.length === 0) return { kind: 'empty' };
      return { kind: 'ready', groups: groupEventsByDay(items, toCentralTime(now).date) };
    }
  }
};

export const HOME_EVENT_LIMIT = 2;

export type HomeEventsView =
  | { kind: 'hidden' }
  | { kind: 'ready'; items: EventOccurrence[]; more: number };

export const homeEventsView = ({
  enabled,
  events,
  now,
}: {
  enabled: boolean;
  events: Loaded<readonly DiningEventRow[]>;
  now: Date;
}): HomeEventsView => {
  if (!enabled || events.status !== 'success') return { kind: 'hidden' };
  const today = toCentralTime(now).date;
  const items = upcomingEventOccurrences(events.data, now).filter((item) => item.date === today);
  if (items.length === 0) return { kind: 'hidden' };
  return {
    kind: 'ready',
    items: items.slice(0, HOME_EVENT_LIMIT),
    more: Math.max(0, items.length - HOME_EVENT_LIMIT),
  };
};

export type EventSheetView =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'ready'; item: EventOccurrence };

export const eventSheetView = (
  events: Loaded<readonly DiningEventRow[]>,
  key: string,
  now: Date,
): EventSheetView => {
  if (events.status === 'pending') return { kind: 'loading' };
  if (events.status === 'error') return { kind: 'missing' };
  const items = upcomingEventOccurrences(events.data, now);
  const [slug, date] = key.split(':');
  const item =
    items.find((candidate) => candidate.key === key) ??
    items.find((candidate) => candidate.event.slug === slug && (!date || candidate.date >= date));
  return item ? { kind: 'ready', item } : { kind: 'missing' };
};

export const eventsTodayDetail = ({
  enabled,
  events,
  now,
}: {
  enabled: boolean;
  events: Loaded<readonly DiningEventRow[]>;
  now: Date;
}): string | undefined => {
  if (!enabled || events.status !== 'success') return undefined;
  const today = toCentralTime(now).date;
  const count = upcomingEventOccurrences(events.data, now).filter(
    (item) => item.date === today,
  ).length;
  return count > 0 ? `${count} today` : undefined;
};

export type HallEventsView = { kind: 'hidden' } | { kind: 'ready'; items: EventOccurrence[] };

export const hallEventsView = ({
  enabled,
  events,
  locationId,
  date,
  now,
}: {
  enabled: boolean;
  events: Loaded<readonly DiningEventRow[]>;
  locationId: string | null;
  date: string;
  now: Date;
}): HallEventsView => {
  if (!enabled || !locationId || events.status !== 'success') return { kind: 'hidden' };
  const items = eventsOnDate(upcomingEventOccurrences(events.data, now), date, locationId);
  return items.length === 0 ? { kind: 'hidden' } : { kind: 'ready', items };
};

export const shortEventPlace = (place: string | null): string | null =>
  place ? place.replace(/ Dining$/, '') : null;
