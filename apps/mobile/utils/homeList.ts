import {
  minutesUntilOpen,
  type PlaceCountdown,
  type PlaceHoursInput,
  placeCountdown,
  placeCountdownText,
  type ZonedNow,
} from '@ut-dining/core';

import { metersBetween } from '~/utils/nearbyAlerts';

export type HomeSort = 'default' | 'nearest';

export type Coordinates = { latitude: number; longitude: number };

export type LocationPermission = 'checking' | 'undetermined' | 'granted' | 'denied';

export type UserPosition =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'found'; coordinates: Coordinates }
  | { kind: 'unavailable' };

export type NearestView =
  | { kind: 'default' }
  | { kind: 'ask'; canAsk: boolean }
  | { kind: 'locating' }
  | { kind: 'nearest'; from: Coordinates };

export const nearestView = (
  sort: HomeSort,
  permission: LocationPermission,
  position: UserPosition,
): NearestView => {
  if (sort === 'default') return { kind: 'default' };
  switch (permission) {
    case 'checking':
      return { kind: 'locating' };
    case 'undetermined':
      return { kind: 'ask', canAsk: true };
    case 'denied':
      return { kind: 'ask', canAsk: false };
    case 'granted':
      switch (position.kind) {
        case 'found':
          return { kind: 'nearest', from: position.coordinates };
        case 'unavailable':
          return { kind: 'default' };
        case 'idle':
        case 'locating':
          return { kind: 'locating' };
      }
  }
};

export type HomePlace = {
  id: string;
  regular_service_hours: unknown;
  force_close: boolean | null;
  latitude: number | null;
  longitude: number | null;
};

const hoursOf = (place: HomePlace): PlaceHoursInput => ({
  regular_service_hours: place.regular_service_hours as PlaceHoursInput['regular_service_hours'],
  force_close: place.force_close,
});

export type HomeRow<T extends HomePlace> = {
  place: T;
  isOpen: boolean;
  countdown: PlaceCountdown | null;
  status: string;
  distance: string | null;
};

export type StatusLine = {
  emphasis: { text: string; kind: PlaceCountdown['kind'] } | null;
  rest: string;
};

const METERS_PER_MILE = 1609.344;

export const formatMiles = (meters: number) =>
  `${Math.max(0.1, Math.round((meters / METERS_PER_MILE) * 10) / 10).toFixed(1)} mi`;

const metersFrom = (from: Coordinates, place: HomePlace) =>
  place.latitude === null || place.longitude === null
    ? null
    : metersBetween(from, { latitude: place.latitude, longitude: place.longitude });

export const statusLine = (row: {
  countdown: PlaceCountdown | null;
  status: string;
  distance: string | null;
}): StatusLine => {
  const parts = [row.countdown ? null : row.status, row.distance].filter(
    (part): part is string => part !== null && part !== '',
  );
  const rest = parts.join(' · ');
  if (!row.countdown) return { emphasis: null, rest };
  return {
    emphasis: { text: placeCountdownText(row.countdown), kind: row.countdown.kind },
    rest: rest === '' ? '' : ` · ${rest}`,
  };
};

const ascending = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1);

const waitToOpen = (place: HomePlace, now: ZonedNow, servesToday: boolean) =>
  servesToday
    ? (minutesUntilOpen(hoursOf(place), now) ?? Number.POSITIVE_INFINITY)
    : Number.POSITIVE_INFINITY;

export const buildHomeRows = <T extends HomePlace>({
  places,
  isOpen,
  servesToday,
  statusText,
  now,
  view,
}: {
  places: T[];
  isOpen: (place: T) => boolean;
  servesToday: (place: T) => boolean;
  statusText: (place: T, open: boolean) => string;
  now: ZonedNow;
  view: NearestView;
}): { open: HomeRow<T>[]; closed: HomeRow<T>[] } => {
  const from = view.kind === 'nearest' ? view.from : null;
  const rows = places.map((place) => {
    const open = isOpen(place);
    const serves = servesToday(place);
    const meters = open && from ? metersFrom(from, place) : null;
    return {
      row: {
        place,
        isOpen: open,
        countdown: serves ? placeCountdown(hoursOf(place), open, now) : null,
        status: statusText(place, open),
        distance: meters === null ? null : formatMiles(meters),
      },
      meters: meters ?? Number.POSITIVE_INFINITY,
      wait: open ? 0 : waitToOpen(place, now, serves),
    };
  });

  const openRows = rows.filter((entry) => entry.row.isOpen);
  const sortedOpen = from ? [...openRows].sort((a, b) => ascending(a.meters, b.meters)) : openRows;
  const closedRows = rows
    .filter((entry) => !entry.row.isOpen)
    .sort((a, b) => ascending(a.wait, b.wait));

  return {
    open: sortedOpen.map((entry) => entry.row),
    closed: closedRows.map((entry) => entry.row),
  };
};
