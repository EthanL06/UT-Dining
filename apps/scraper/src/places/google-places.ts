import { WEEKDAYS } from '@ut-dining/core';
import { END_OF_DAY } from './time.ts';
import type { WeekRanges } from './uhd-hours.ts';

export const GOOGLE_PLACES_HOST = 'https://places.googleapis.com';
export const GOOGLE_PLACES_FIELDS = 'regularOpeningHours,businessStatus';

export const googlePlaceUrl = (placeId: string) => `${GOOGLE_PLACES_HOST}/v1/places/${placeId}`;

export const isGooglePlaceUrl = (url: string) => url.startsWith(`${GOOGLE_PLACES_HOST}/`);

export const googlePlaceHeaders = (apiKey: string) => ({
  'X-Goog-Api-Key': apiKey,
  'X-Goog-FieldMask': GOOGLE_PLACES_FIELDS,
});

interface GooglePoint {
  day: number;
  hour: number;
  minute: number;
}

interface GooglePlace {
  businessStatus?: string;
  regularOpeningHours?: { periods?: { open: GooglePoint; close?: GooglePoint }[] };
}

const CLOSED_STATUS: Record<string, string> = {
  CLOSED_TEMPORARILY: 'Google lists it as temporarily closed',
  CLOSED_PERMANENTLY: 'Google lists it as permanently closed',
};

const GOOGLE_DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

const toHhmm = ({ hour, minute }: GooglePoint) => hour * 100 + minute;

export const parseGooglePlaceHours = (json: string): { week: WeekRanges } | { error: string } => {
  let place: GooglePlace;
  try {
    place = JSON.parse(json) as GooglePlace;
  } catch {
    return { error: 'Unreadable Google Places answer' };
  }
  const closed = place.businessStatus && CLOSED_STATUS[place.businessStatus];
  if (closed) return { error: closed };
  const periods = place.regularOpeningHours?.periods ?? [];
  if (periods.length === 0) return { error: 'Google lists no opening hours' };

  const week = Object.fromEntries(WEEKDAYS.map((day) => [day, []])) as unknown as WeekRanges;
  const add = (dayIndex: number, open: number, close: number) => {
    const day = GOOGLE_DAYS[dayIndex % 7];
    week[day] = [...week[day], { open, close }];
  };

  for (const { open, close } of periods) {
    if (!close) {
      for (const index of GOOGLE_DAYS.keys()) add(index, 0, END_OF_DAY);
      continue;
    }
    const start = toHhmm(open);
    const end = toHhmm(close);
    if (close.day === open.day && end > start) {
      add(open.day, start, end);
      continue;
    }
    add(open.day, start, END_OF_DAY);
    if (end > 0) add(open.day + 1, 0, end);
  }

  for (const day of WEEKDAYS) week[day] = [...week[day]].sort((a, b) => a.open - b.open);
  return { week };
};
