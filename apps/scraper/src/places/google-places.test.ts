import { describe, expect, it } from 'vitest';
import { googlePlaceUrl, isGooglePlaceUrl, parseGooglePlaceHours } from './google-places.ts';
import { parseVendorHours } from './vendors.ts';

const point = (day: number, hour: number, minute = 0) => ({ day, hour, minute });

const place = (periods: unknown[], businessStatus = 'OPERATIONAL') =>
  JSON.stringify({ businessStatus, regularOpeningHours: { periods } });

const lateNight = place([
  { open: point(1, 10, 30), close: point(2, 2) },
  { open: point(2, 10, 30), close: point(3, 0) },
  { open: point(5, 11), close: point(5, 21) },
]);

describe('Google Places hours', () => {
  it('moves hours past midnight onto the next day', () => {
    const parsed = parseGooglePlaceHours(lateNight);
    expect('week' in parsed && parsed.week.monday).toEqual([{ open: 1030, close: 2359 }]);
    expect('week' in parsed && parsed.week.tuesday).toEqual([
      { open: 0, close: 200 },
      { open: 1030, close: 2359 },
    ]);
    expect('week' in parsed && parsed.week.wednesday).toEqual([]);
    expect('week' in parsed && parsed.week.friday).toEqual([{ open: 1100, close: 2100 }]);
    expect('week' in parsed && parsed.week.sunday).toEqual([]);
  });

  it('wraps Saturday night into Sunday morning', () => {
    const parsed = parseGooglePlaceHours(place([{ open: point(6, 18), close: point(0, 1) }]));
    expect('week' in parsed && parsed.week.saturday).toEqual([{ open: 1800, close: 2359 }]);
    expect('week' in parsed && parsed.week.sunday).toEqual([{ open: 0, close: 100 }]);
  });

  it('reads a period with no close as open all day, every day', () => {
    const parsed = parseGooglePlaceHours(place([{ open: point(0, 0) }]));
    expect('week' in parsed && parsed.week.thursday).toEqual([{ open: 0, close: 2359 }]);
  });

  it('reports closed places and missing hours instead of guessing', () => {
    expect(parseGooglePlaceHours(place([], 'CLOSED_TEMPORARILY'))).toEqual({
      error: 'Google lists it as temporarily closed',
    });
    expect(parseGooglePlaceHours(JSON.stringify({ businessStatus: 'OPERATIONAL' }))).toEqual({
      error: 'Google lists no opening hours',
    });
    expect(parseGooglePlaceHours('<html>')).toEqual({ error: 'Unreadable Google Places answer' });
  });

  it('is reachable as a vendor kind and keeps the key out of the URL', () => {
    const url = googlePlaceUrl('ChIJ123');
    expect(url).toBe('https://places.googleapis.com/v1/places/ChIJ123');
    expect(isGooglePlaceUrl(url)).toBe(true);
    expect(isGooglePlaceUrl('https://luckylabcoffee.com/locations')).toBe(false);
    const parsed = parseVendorHours({ kind: 'google-places', url }, lateNight);
    expect('week' in parsed && parsed.week.tuesday[0]).toEqual({ open: 0, close: 200 });
  });
});
