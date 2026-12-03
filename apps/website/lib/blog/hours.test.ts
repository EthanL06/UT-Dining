import { describe, expect, it } from 'vitest';
import {
  chartDays,
  type DiningHall,
  dayBars,
  formatClock,
  groupHalls,
  shortHallName,
} from './hours';

const open = (...ranges: [number, number][]) => ({
  isClosed: false,
  timeRanges: ranges.map(([o, c]) => ({ open: o, close: c })),
});

const closed = { isClosed: true, timeRanges: [] };

const week = (day: ReturnType<typeof open>) => ({
  sunday: day,
  monday: day,
  tuesday: day,
  wednesday: day,
  thursday: day,
  friday: day,
  saturday: day,
});

const hall = (name: string, day: ReturnType<typeof open>): DiningHall => ({
  name,
  address: null,
  regular_service_hours: week(day),
  meal_times: [],
  methods_of_payment: [],
});

describe('dayBars', () => {
  it('places a range on the 7 AM to midnight axis', () => {
    expect(dayBars(open([700, 2200]))).toEqual([{ left: 0, width: 88.2 }]);
  });

  it('keeps split days as two bars', () => {
    expect(dayBars(open([900, 1400], [1630, 2100]))).toEqual([
      { left: 11.8, width: 29.4 },
      { left: 55.9, width: 26.5 },
    ]);
  });

  it('runs a 23:59 close to the end of the axis', () => {
    expect(dayBars(open([2200, 2359]))).toEqual([{ left: 88.2, width: 11.8 }]);
  });

  it('clips hours before 7 AM and drops ranges outside the axis', () => {
    expect(dayBars(open([600, 800], [100, 300]))).toEqual([{ left: 0, width: 5.9 }]);
  });

  it('returns nothing for a closed or missing day', () => {
    expect(dayBars(closed)).toEqual([]);
    expect(dayBars(undefined)).toEqual([]);
  });
});

describe('groupHalls', () => {
  it('groups halls with the same week', () => {
    const groups = groupHalls([
      hall('J2 Dining', open([700, 2200])),
      hall('JCL Dining', open([1030, 1500])),
      hall('Kins Dining', open([700, 2200])),
    ]);
    expect(groups.map((group) => group.names)).toEqual([
      ['J2 Dining', 'Kins Dining'],
      ['JCL Dining'],
    ]);
  });
});

describe('formatting', () => {
  it('keeps leading zeros on hours', () => {
    expect(formatClock(900)).toBe('09:00 AM');
    expect(formatClock(1630)).toBe('04:30 PM');
  });

  it('shortens hall names', () => {
    expect(shortHallName('Kins Dining')).toBe('Kins');
  });
});

describe('chartDays', () => {
  it('starts on today in Central time and runs seven days', () => {
    const days = chartDays(new Date('2026-12-04T03:00:00Z'));
    expect(days.map((day) => day.key)).toEqual([
      'thursday',
      'friday',
      'saturday',
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
    ]);
    expect(days[0]).toMatchObject({ label: 'Thu', date: 'Dec 3', today: true });
    expect(days[4]).toMatchObject({ label: 'Mon', date: 'Dec 7', today: false });
  });
});
