import { describe, expect, it } from 'vitest';
import { getOpenRanges, isHhmm, isOpenAt } from './hours.ts';
import {
  assertMealTimes,
  assertServiceHours,
  checkMealTimes,
  checkServiceHours,
} from './hours-check.ts';

const open = (ranges: { open: number; close: number }[]) => ({
  isClosed: false,
  timeRanges: ranges,
});
const closed = { isClosed: true, timeRanges: [] };

const week = {
  sunday: closed,
  monday: open([{ open: 700, close: 1400 }]),
  tuesday: open([
    { open: 700, close: 1000 },
    { open: 1100, close: 2359 },
  ]),
  wednesday: open([{ open: 0, close: 200 }]),
  thursday: null,
  friday: open([{ open: 700, close: 1400 }]),
  saturday: closed,
};

describe('isHhmm', () => {
  it('accepts clock times from 0000 to 2359 only', () => {
    expect([0, 700, 1259, 2359].every(isHhmm)).toBe(true);
    expect([-1, 2400, 760, 12.5, '700', null].some(isHhmm)).toBe(false);
  });

  it('lets a range close at 2400, the end of the day', () => {
    expect(checkServiceHours({ monday: open([{ open: 1230, close: 2400 }]) })).toEqual([]);
    expect(checkServiceHours({ monday: open([{ open: 2400, close: 2400 }]) })).toHaveLength(1);
  });
});

describe('checkServiceHours', () => {
  it('accepts a normal week, closed days and missing days', () => {
    expect(checkServiceHours(week)).toEqual([]);
    expect(checkServiceHours({ monday: open([{ open: 900, close: 1700 }]) })).toEqual([]);
  });

  it('rejects ranges with string times, closes before opens and impossible times', () => {
    expect(
      checkServiceHours({
        monday: open([{ open: '7:00', close: 1400 } as never]),
        tuesday: open([{ open: 1400, close: 900 }]),
        wednesday: open([{ open: 700, close: 2401 }]),
      }),
    ).toEqual([
      'monday range 1 needs an open and a later close time from 0000 to 2400',
      'tuesday range 1 needs an open and a later close time from 0000 to 2400',
      'wednesday range 1 needs an open and a later close time from 0000 to 2400',
    ]);
  });

  it('rejects overlapping ranges but allows back to back ones', () => {
    expect(
      checkServiceHours({
        monday: open([
          { open: 700, close: 1100 },
          { open: 1000, close: 1400 },
        ]),
      }),
    ).toEqual(['monday has overlapping ranges']);
    expect(
      checkServiceHours({
        monday: open([
          { open: 700, close: 1100 },
          { open: 1100, close: 1400 },
        ]),
      }),
    ).toEqual([]);
  });

  it('rejects shapes that are not a week', () => {
    expect(checkServiceHours(null)).toEqual(['Hours must have one entry per weekday']);
    expect(checkServiceHours([])).toEqual(['Hours must have one entry per weekday']);
    expect(checkServiceHours({ funday: closed })).toEqual(['funday is not a weekday']);
    expect(checkServiceHours({ monday: { isClosed: 'no', timeRanges: {} } })).toEqual([
      'monday isClosed must be true or false',
      'monday timeRanges must be a list',
    ]);
  });
});

describe('checkMealTimes', () => {
  it('accepts named meals with a start before the end', () => {
    expect(
      checkMealTimes([
        { name: 'Breakfast', start_time: 700, end_time: 1030 },
        { name: 'Lunch', start_time: 1100, end_time: 1600 },
      ]),
    ).toEqual([]);
    expect(checkMealTimes([])).toEqual([]);
  });

  it('names each broken meal', () => {
    expect(
      checkMealTimes([
        { name: '', start_time: 700, end_time: 1030 },
        { name: 'Dinner', start_time: 2000, end_time: 1600 },
        'Lunch',
      ]),
    ).toEqual([
      'Meal 1 needs a name',
      'Meal 2 needs a start and a later end time from 0000 to 2400',
      'Meal 3 is not a meal time',
    ]);
    expect(checkMealTimes({})).toEqual(['Meal times must be a list']);
  });
});

describe('assertServiceHours and assertMealTimes', () => {
  it('return valid values and throw with every problem otherwise', () => {
    expect(assertServiceHours(week)).toBe(week);
    expect(() => assertServiceHours({ monday: open([{ open: 900, close: 800 }]) })).toThrow(
      'Invalid hours: monday range 1 needs an open and a later close time from 0000 to 2400',
    );
    expect(() => assertMealTimes([{ name: 'Lunch' }])).toThrow(
      'Invalid meal times: Meal 1 needs a start and a later end time from 0000 to 2400',
    );
  });
});

describe('getOpenRanges with bad stored data', () => {
  it('skips ranges it cannot read instead of showing wrong hours', () => {
    const hours = {
      monday: open([{ open: '7:00', close: 1100 } as never, { open: 1200, close: 1400 }]),
    };
    expect(getOpenRanges(hours, 'monday')).toEqual([{ open: 1200, close: 1400 }]);
    expect(isOpenAt(hours, 'monday', 800)).toBe(false);
    expect(isOpenAt(hours, 'monday', 1300)).toBe(true);
  });

  it('treats a day with only unreadable ranges as closed', () => {
    expect(getOpenRanges({ monday: open([{ open: 1400, close: 900 }]) }, 'monday')).toBeNull();
  });
});
