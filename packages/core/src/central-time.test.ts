import { describe, expect, it } from 'vitest';

import {
  addDaysToDateKey,
  centralDateTimeToInstant,
  daysBetweenDateKeys,
  formatCentral,
  formatCentralDateKey,
  toCentralTime,
} from './central-time.ts';

describe('toCentralTime', () => {
  it('converts during daylight saving time (UTC-5)', () => {
    expect(toCentralTime(new Date('2026-10-25T17:23:00Z'))).toEqual({
      date: '2026-10-25',
      day: 'sunday',
      time: 1223,
    });
  });

  it('converts during standard time (UTC-6)', () => {
    expect(toCentralTime(new Date('2026-01-15T14:05:00Z'))).toEqual({
      date: '2026-01-15',
      day: 'thursday',
      time: 805,
    });
  });

  it('keeps the previous calendar day late in the evening', () => {
    expect(toCentralTime(new Date('2026-10-31T03:30:00Z'))).toEqual({
      date: '2026-10-30',
      day: 'friday',
      time: 2230,
    });
  });

  it('reports midnight as 0', () => {
    expect(toCentralTime(new Date('2026-10-26T05:00:00Z')).time).toBe(0);
  });

  it('matches Intl.DateTimeFormat across DST spring-forward, fall-back, and leap years', () => {
    const intl = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'long',
    });
    const reference = (d: Date) => {
      const parts = Object.fromEntries(intl.formatToParts(d).map((p) => [p.type, p.value]));
      return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        day: parts.weekday.toLowerCase(),
        time: Number(parts.hour) * 100 + Number(parts.minute),
      };
    };

    const windows = [
      '2026-03-08T00:00:00Z',
      '2026-11-01T00:00:00Z',
      '2028-02-28T18:00:00Z',
      '2026-12-31T20:00:00Z',
    ];
    for (const startIso of windows) {
      const base = Date.parse(startIso);
      for (let h = 0; h < 36; h += 1) {
        for (const min of [0, 30, 59]) {
          const instant = new Date(base + h * 3_600_000 + min * 60_000);
          expect(toCentralTime(instant)).toEqual(reference(instant));
        }
      }
    }
  });
});

describe('formatCentral', () => {
  it('formats an instant in Central time whatever the device zone', () => {
    expect(formatCentral('2026-11-27T05:30:00Z', { hour: 'numeric', minute: '2-digit' })).toBe(
      '11:30 PM',
    );
    expect(formatCentral('2026-11-27T05:30:00Z', { month: 'short', day: 'numeric' })).toBe(
      'Nov 26',
    );
  });

  it('shows Invalid Date for a bad value instead of throwing', () => {
    expect(formatCentral('not a date')).toBe('Invalid Date');
  });
});

describe('formatCentralDateKey', () => {
  it('keeps the calendar day of the key', () => {
    expect(formatCentralDateKey('2026-11-01', { month: 'long', year: 'numeric' })).toBe(
      'November 2026',
    );
    expect(
      formatCentralDateKey('2026-03-08', { weekday: 'long', month: 'short', day: 'numeric' }),
    ).toBe('Sunday, Mar 8');
  });

  it('gives the same text for repeated calls that share a cached formatter', () => {
    const options = { weekday: 'narrow', day: 'numeric' } as const;
    expect(formatCentralDateKey('2026-12-01', options)).toBe('1 T');
    expect(formatCentralDateKey('2026-12-02', { ...options })).toBe('2 W');
  });
});

describe('addDaysToDateKey', () => {
  it('moves across months, years, leap days and DST changes', () => {
    expect(addDaysToDateKey('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysToDateKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToDateKey('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysToDateKey('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDaysToDateKey('2026-11-01', 0)).toBe('2026-11-01');
  });
});

describe('daysBetweenDateKeys', () => {
  it('counts calendar days across a DST change', () => {
    expect(daysBetweenDateKeys('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetweenDateKeys('2026-11-27', '2026-11-26')).toBe(-1);
  });
});

describe('centralDateTimeToInstant', () => {
  it('turns a Central date and time into the right instant in winter and summer', () => {
    expect(centralDateTimeToInstant('2026-12-02', 1100).toISOString()).toBe(
      '2026-12-02T17:00:00.000Z',
    );
    expect(centralDateTimeToInstant('2026-07-02', 1130).toISOString()).toBe(
      '2026-07-02T16:30:00.000Z',
    );
    expect(centralDateTimeToInstant('2026-12-02', 2359).toISOString()).toBe(
      '2026-12-03T05:59:00.000Z',
    );
  });

  it('round-trips through toCentralTime', () => {
    const instant = centralDateTimeToInstant('2026-03-08', 1015);
    expect(toCentralTime(instant)).toMatchObject({ date: '2026-03-08', time: 1015 });
  });
});
