import type { ServiceHours, ZonedNow } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';

import { buildHomeRows, formatMiles, type HomePlace, nearestView, statusLine } from './homeList';

const closed = { isClosed: true, timeRanges: [] };
const hours = (open: number, close: number): ServiceHours => {
  const day = { isClosed: false, timeRanges: [{ open, close }] };
  return {
    sunday: closed,
    monday: day,
    tuesday: day,
    wednesday: day,
    thursday: day,
    friday: day,
    saturday: closed,
  };
};

type Place = HomePlace & { name: string };

const place = (
  name: string,
  open: number,
  close: number,
  coordinates: [number, number] | null = null,
  forceClose = false,
): Place => ({
  id: name,
  name,
  regular_service_hours: hours(open, close),
  force_close: forceClose,
  latitude: coordinates ? coordinates[0] : null,
  longitude: coordinates ? coordinates[1] : null,
});

const now: ZonedNow = { date: '2026-12-02', day: 'wednesday', time: 1935 };
const jester = { latitude: 30.2827, longitude: -97.7369 };

const j2 = place('J2 Dining', 700, 2000, [30.2829, -97.7368]);
const kins = place('Kins Dining', 700, 2100, [30.2905, -97.7395]);
const gabriels = place("Gabriel's Café", 700, 2359, [30.2849, -97.7344]);
const littlefield = place('Littlefield Patio Café', 2000, 2300, [30.2876, -97.7398]);
const varsity = place('Varsity Grounds', 700, 1500);
const shakeSmart = place('Shake Smart', 700, 2100, null, true);

const places = [j2, kins, gabriels, littlefield, varsity, shakeSmart];

const isOpen = (entry: Place) =>
  !entry.force_close && [j2, kins, gabriels].some((open) => open.id === entry.id);

const build = (view = nearestView('default', 'granted', { kind: 'idle' }), serves = true) =>
  buildHomeRows({
    places,
    isOpen,
    servesToday: () => serves,
    statusText: (_entry, open) => (open ? 'Open' : 'Closed'),
    now,
    view,
  });

describe('nearestView', () => {
  it('keeps the usual order unless Nearest is on', () => {
    expect(nearestView('default', 'denied', { kind: 'idle' })).toEqual({ kind: 'default' });
  });

  it('asks for location when Nearest is on without permission', () => {
    expect(nearestView('nearest', 'undetermined', { kind: 'idle' })).toEqual({
      kind: 'ask',
      canAsk: true,
    });
    expect(nearestView('nearest', 'denied', { kind: 'idle' })).toEqual({
      kind: 'ask',
      canAsk: false,
    });
  });

  it('waits for a position, then sorts from it', () => {
    expect(nearestView('nearest', 'checking', { kind: 'idle' })).toEqual({ kind: 'locating' });
    expect(nearestView('nearest', 'granted', { kind: 'locating' })).toEqual({ kind: 'locating' });
    expect(nearestView('nearest', 'granted', { kind: 'found', coordinates: jester })).toEqual({
      kind: 'nearest',
      from: jester,
    });
    expect(nearestView('nearest', 'granted', { kind: 'unavailable' })).toEqual({
      kind: 'default',
    });
  });
});

describe('buildHomeRows', () => {
  it('keeps the usual order for open places and counts down the last hour', () => {
    const { open } = build();
    expect(open.map((row) => row.place.name)).toEqual([
      'J2 Dining',
      'Kins Dining',
      "Gabriel's Café",
    ]);
    expect(open[0].countdown).toEqual({ kind: 'closes-in', minutes: 25 });
    expect(open[1].countdown).toBeNull();
    expect(open.every((row) => row.distance === null)).toBe(true);
  });

  it('sorts closed places by when they next open, force-closed last', () => {
    const { closed: rows } = build();
    expect(rows.map((row) => row.place.name)).toEqual([
      'Littlefield Patio Café',
      'Varsity Grounds',
      'Shake Smart',
    ]);
    expect(rows[0].countdown).toEqual({ kind: 'opens-in', minutes: 25 });
  });

  it('sorts open places by distance and shows it when Nearest has a position', () => {
    const { open, closed: rows } = build({ kind: 'nearest', from: jester });
    expect(open.map((row) => row.place.name)).toEqual([
      'J2 Dining',
      "Gabriel's Café",
      'Kins Dining',
    ]);
    expect(open[0].distance).toBe('0.1 mi');
    expect(rows.every((row) => row.distance === null)).toBe(true);
  });

  it('puts open places without a map pin last when sorting by distance', () => {
    const unpinned = { ...kins, latitude: null, longitude: null };
    const { open } = buildHomeRows({
      places: [unpinned, gabriels],
      isOpen: () => true,
      servesToday: () => true,
      statusText: () => 'Open',
      now,
      view: { kind: 'nearest', from: jester },
    });
    expect(open.map((row) => [row.place.name, row.distance])).toEqual([
      ["Gabriel's Café", '0.2 mi'],
      ['Kins Dining', null],
    ]);
  });

  it('never counts down a place that serves no menu today', () => {
    const { open, closed: rows } = build(undefined, false);
    expect(open[0].countdown).toBeNull();
    expect(rows[0].countdown).toBeNull();
  });
});

describe('statusLine', () => {
  it('leads with the countdown and adds the distance', () => {
    expect(
      statusLine({
        countdown: { kind: 'closes-in', minutes: 25 },
        status: 'Open until 08:00 PM',
        distance: '0.2 mi',
      }),
    ).toEqual({ emphasis: { text: 'Closes in 25 min', kind: 'closes-in' }, rest: ' · 0.2 mi' });
  });

  it('shows the usual status with or without a distance', () => {
    expect(
      statusLine({ countdown: null, status: 'Open until 09:00 PM', distance: '0.8 mi' }),
    ).toEqual({ emphasis: null, rest: 'Open until 09:00 PM · 0.8 mi' });
    expect(
      statusLine({ countdown: { kind: 'opens-in', minutes: 5 }, status: 'x', distance: null }),
    ).toEqual({ emphasis: { text: 'Opens in 5 min', kind: 'opens-in' }, rest: '' });
  });
});

describe('formatMiles', () => {
  it('rounds to a tenth of a mile and never shows zero', () => {
    expect(formatMiles(10)).toBe('0.1 mi');
    expect(formatMiles(1609.344 * 1.26)).toBe('1.3 mi');
  });
});
