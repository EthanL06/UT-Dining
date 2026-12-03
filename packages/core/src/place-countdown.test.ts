import { describe, expect, it } from 'vitest';

import type { ServiceHours, Weekday } from './hours.ts';
import {
  minutesUntilClose,
  minutesUntilOpen,
  placeCountdown,
  placeCountdownText,
} from './place-countdown.ts';

const day = (open: number, close: number) => ({ isClosed: false, timeRanges: [{ open, close }] });
const closed = { isClosed: true, timeRanges: [] };

const week = (schedule: Partial<ServiceHours>): ServiceHours => ({
  sunday: closed,
  monday: closed,
  tuesday: closed,
  wednesday: closed,
  thursday: closed,
  friday: closed,
  saturday: closed,
  ...schedule,
});

const place = (schedule: Partial<ServiceHours>, forceClose = false) => ({
  regular_service_hours: week(schedule),
  force_close: forceClose,
});

const at = (day: Weekday, time: number) => ({ date: '2026-12-02', day, time });

const dinner = place({ tuesday: day(700, 2000), wednesday: day(700, 2000) });

describe('placeCountdown', () => {
  it('counts down the last hour before closing', () => {
    expect(placeCountdown(dinner, true, at('tuesday', 1900))).toEqual({
      kind: 'closes-in',
      minutes: 60,
    });
    expect(placeCountdown(dinner, true, at('tuesday', 1901))).toEqual({
      kind: 'closes-in',
      minutes: 59,
    });
    expect(placeCountdown(dinner, true, at('tuesday', 1959))).toEqual({
      kind: 'closes-in',
      minutes: 1,
    });
  });

  it('shows nothing when closing is more than an hour away', () => {
    expect(placeCountdown(dinner, true, at('tuesday', 1859))).toBeNull();
  });

  it('counts down the last hour before opening', () => {
    expect(placeCountdown(dinner, false, at('tuesday', 635))).toEqual({
      kind: 'opens-in',
      minutes: 25,
    });
    expect(placeCountdown(dinner, false, at('tuesday', 559))).toBeNull();
    expect(placeCountdown(dinner, false, at('tuesday', 2030))).toBeNull();
  });

  it('counts across midnight to an opening early tomorrow', () => {
    const lateNight = place({ tuesday: day(1800, 2300), wednesday: day(0, 200) });
    expect(placeCountdown(lateNight, false, at('tuesday', 2330))).toEqual({
      kind: 'opens-in',
      minutes: 30,
    });
  });

  it('keeps counting through midnight when hours carry over to tomorrow', () => {
    const overnight = place({ tuesday: day(1800, 2359), wednesday: day(0, 30) });
    expect(minutesUntilClose(overnight, at('tuesday', 2340))).toBe(50);
    expect(placeCountdown(overnight, true, at('tuesday', 2340))).toEqual({
      kind: 'closes-in',
      minutes: 50,
    });
    expect(placeCountdown(overnight, true, at('tuesday', 2300))).toBeNull();
  });

  it('treats 11:59 PM as the end of the day', () => {
    const lateNight = place({ tuesday: day(1800, 2359) });
    expect(minutesUntilClose(lateNight, at('tuesday', 2330))).toBe(30);
  });

  it('never counts down a force-closed place or one with no hours', () => {
    expect(
      placeCountdown(place({ tuesday: day(700, 2000) }, true), false, at('tuesday', 650)),
    ).toBe(null);
    expect(placeCountdown(place({}), false, at('tuesday', 650))).toBeNull();
    expect(minutesUntilOpen(place({}), at('tuesday', 650))).toBeNull();
  });
});

describe('minutesUntilOpen', () => {
  it('counts to the next opening on a later day', () => {
    expect(minutesUntilOpen(dinner, at('tuesday', 2100))).toBe(10 * 60);
    expect(minutesUntilOpen(dinner, at('wednesday', 2100))).toBe(6 * 1440 - 14 * 60);
  });
});

describe('placeCountdownText', () => {
  it('reads as a short countdown', () => {
    expect(placeCountdownText({ kind: 'closes-in', minutes: 25 })).toBe('Closes in 25 min');
    expect(placeCountdownText({ kind: 'opens-in', minutes: 1 })).toBe('Opens in 1 min');
  });
});
