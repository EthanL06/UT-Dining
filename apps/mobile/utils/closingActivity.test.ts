import type { ServiceHours } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';

import {
  closingButton,
  isTrackingPlace,
  planClosingActivity,
  qaClosingActivityProps,
} from './closingActivity';

const closed = { isClosed: true, timeRanges: [] };
const weekdays = (open: number, close: number): ServiceHours => {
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

const j2 = { regular_service_hours: weekdays(700, 2100), force_close: false };
const wednesdayEvening = new Date('2026-12-03T02:35:30Z');

describe('planClosingActivity', () => {
  it('counts down to closing and names the next opening', () => {
    const plan = planClosingActivity(j2, 'J2 Dining', wednesdayEvening);
    expect(plan.kind).toBe('trackable');
    if (plan.kind !== 'trackable') return;
    expect(plan.closesAt.toISOString()).toBe('2026-12-03T03:00:00.000Z');
    expect(plan.props).toEqual({
      name: 'J2 Dining',
      startedAt: wednesdayEvening.getTime(),
      closesAt: Date.parse('2026-12-03T03:00:00Z'),
      closesLabel: 'Closes 09:00 PM',
      opensLabel: 'Opens 07:00 AM',
    });
  });

  it('names the weekday when the next opening is after tomorrow', () => {
    const fridayEvening = new Date('2026-12-05T02:00:00Z');
    const plan = planClosingActivity(j2, 'J2 Dining', fridayEvening);
    expect(plan.kind === 'trackable' && plan.props.opensLabel).toBe('Opens Mon 07:00 AM');
  });

  it('has nothing to track when the place is closed', () => {
    const lateNight = new Date('2026-12-03T04:00:00Z');
    expect(planClosingActivity(j2, 'J2 Dining', lateNight)).toEqual({ kind: 'closed' });
  });

  it('has nothing to track when the place is closed for the day by hand', () => {
    const place = { ...j2, force_close: true };
    expect(planClosingActivity(place, 'J2 Dining', wednesdayEvening)).toEqual({ kind: 'closed' });
  });

  it('runs past midnight when the place stays open into the next day', () => {
    const lateHours: ServiceHours = {
      ...weekdays(700, 2359),
      thursday: { isClosed: false, timeRanges: [{ open: 0, close: 200 }] },
    };
    const plan = planClosingActivity(
      { regular_service_hours: lateHours, force_close: false },
      "Gabriel's Café",
      new Date('2026-12-03T05:00:00Z'),
    );
    expect(plan.kind === 'trackable' && plan.props.closesLabel).toBe('Closes 02:00 AM');
  });
});

describe('isTrackingPlace', () => {
  const now = new Date('2026-12-03T02:40:00Z');
  const tracked = { location: 'J2 Dining', closesAt: Date.parse('2026-12-03T03:00:00Z') };

  it('is true for the tracked place before it closes', () => {
    expect(isTrackingPlace(tracked, 'J2 Dining', now)).toBe(true);
  });

  it('is false for another place, after closing, or with nothing tracked', () => {
    expect(isTrackingPlace(tracked, 'Kins Dining', now)).toBe(false);
    expect(isTrackingPlace(tracked, 'J2 Dining', new Date('2026-12-03T03:00:00Z'))).toBe(false);
    expect(isTrackingPlace(null, 'J2 Dining', now)).toBe(false);
  });
});

describe('closingButton', () => {
  it('offers to start while the place is open', () => {
    expect(closingButton(true, 'trackable', false)).toBe('start');
  });

  it('offers to stop while tracking, even after closing', () => {
    expect(closingButton(true, 'trackable', true)).toBe('stop');
    expect(closingButton(true, 'closed', true)).toBe('stop');
  });

  it('hides when closed or when the phone cannot show it', () => {
    expect(closingButton(true, 'closed', false)).toBe('hidden');
    expect(closingButton(false, 'trackable', false)).toBe('hidden');
  });
});

describe('qaClosingActivityProps', () => {
  it('closes the given number of minutes from now on the real clock', () => {
    const now = new Date('2026-12-03T06:25:00Z');
    expect(qaClosingActivityProps('J2 Dining', now, 2)).toEqual({
      name: 'J2 Dining',
      startedAt: now.getTime(),
      closesAt: Date.parse('2026-12-03T06:27:00Z'),
      closesLabel: 'Closes 12:27 AM',
      opensLabel: 'Opens 07:00 AM',
    });
  });
});
