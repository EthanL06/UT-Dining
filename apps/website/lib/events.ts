import {
  type DiningEventRow,
  type EventOccurrence,
  eventAnchor,
  formatEventTimes,
  groupEventsByDay,
  slugify,
  toCentralTime,
  upcomingEventOccurrences,
} from '@ut-dining/core';
import { rest } from '@/lib/share-data';

export type EventPlace = { name: string; href: string | null };

export type EventCard = {
  key: string;
  anchor: string;
  title: string;
  times: string;
  places: EventPlace[];
  locationText: string | null;
  description: string | null;
  image: { url: string; alt: string } | null;
  calendarUrl: string | null;
  sourceUrl: string;
};

export type EventDay = {
  date: string;
  label: string;
  weekday: string;
  day: string;
  cards: EventCard[];
};

export type PlaceLink = { id: string; name: string | null; has_menus: boolean | null };

const EVENT_SELECT =
  'slug,title,description,starts_at,ends_at,all_day,location_text,location_ids,image_url,image_alt,source_url,calendar_url';

const toCard = (item: EventOccurrence, places: Map<string, PlaceLink>): EventCard => {
  const matched = item.event.location_ids.flatMap((id) => {
    const place = places.get(id);
    const name = place?.name?.trim();
    if (!name) return [];
    return [{ name, href: place?.has_menus ? `/place/${slugify(name)}/` : null }];
  });
  return {
    key: item.key,
    anchor: eventAnchor(item.key),
    title: item.event.title,
    times: formatEventTimes(item.times),
    places: matched,
    locationText: matched.length > 0 ? null : item.event.location_text,
    description: item.event.description,
    image: item.event.image_url
      ? { url: item.event.image_url, alt: item.event.image_alt ?? '' }
      : null,
    calendarUrl: item.event.calendar_url,
    sourceUrl: item.event.source_url,
  };
};

export const buildEventDays = (
  rows: readonly DiningEventRow[],
  places: readonly PlaceLink[],
  now: Date,
): EventDay[] => {
  const byId = new Map(places.map((place) => [place.id, place]));
  const today = toCentralTime(now).date;
  return groupEventsByDay(upcomingEventOccurrences(rows, now), today).map((group) => ({
    date: group.date,
    label: group.label,
    weekday: group.weekday,
    day: group.day,
    cards: group.items.map((item) => toCard(item, byId)),
  }));
};

export const getEventDays = async (now = new Date()): Promise<EventDay[]> => {
  const since = new Date(now.getTime() - 86_400_000).toISOString();
  const [rows, places] = await Promise.all([
    rest<DiningEventRow[]>(
      `dining_events?select=${EVENT_SELECT}&ends_at=gte.${encodeURIComponent(since)}&order=starts_at.asc`,
    ),
    rest<PlaceLink[]>('location?select=id,name,has_menus'),
  ]);
  return buildEventDays(rows ?? [], places ?? [], now);
};
