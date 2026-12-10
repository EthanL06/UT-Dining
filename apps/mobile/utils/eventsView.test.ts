import type { DiningEventRow } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import {
  eventSheetView,
  eventsPageView,
  eventsTodayDetail,
  hallEventsView,
  homeEventsView,
  shortEventPlace,
} from './eventsView';

const row = (slug: string, starts: string, ends: string): DiningEventRow => ({
  slug,
  title: slug,
  description: null,
  starts_at: starts,
  ends_at: ends,
  all_day: false,
  location_text: 'J2 and Kins Dining',
  location_ids: ['j2'],
  image_url: null,
  image_alt: null,
  source_url: `https://housing.utexas.edu/events/${slug}`,
  calendar_url: null,
});

const NOW = new Date('2026-12-08T13:00:00-06:00');
const TODAY_A = row('a', '2026-12-08T12:00:00-06:00', '2026-12-08T14:00:00-06:00');
const TODAY_B = row('b', '2026-12-08T17:00:00-06:00', '2026-12-08T18:00:00-06:00');
const TODAY_C = row('c', '2026-12-08T22:00:00-06:00', '2026-12-08T23:59:00-06:00');
const TOMORROW = row('d', '2026-12-09T12:00:00-06:00', '2026-12-09T13:00:00-06:00');
const ENDED = row('e', '2026-12-08T08:00:00-06:00', '2026-12-08T09:00:00-06:00');

describe('eventsPageView', () => {
  it('shows a skeleton until events arrive, never the empty state', () => {
    expect(eventsPageView({ status: 'pending' }, NOW)).toEqual({ kind: 'loading' });
  });

  it('is empty when nothing is coming up', () => {
    expect(eventsPageView({ status: 'success', data: [ENDED] }, NOW)).toEqual({ kind: 'empty' });
  });

  it('says when events could not load', () => {
    expect(eventsPageView({ status: 'error' }, NOW)).toEqual({ kind: 'error' });
  });

  it('groups upcoming events by day', () => {
    const view = eventsPageView({ status: 'success', data: [TOMORROW, TODAY_A, ENDED] }, NOW);
    expect(
      view.kind === 'ready' &&
        view.groups.map((group) => [group.label, group.items.map((item) => item.event.slug)]),
    ).toEqual([
      ['Today', ['a']],
      ['Tomorrow', ['d']],
    ]);
  });
});

describe('homeEventsView', () => {
  it('shows only events today, two at most', () => {
    const view = homeEventsView({
      enabled: true,
      events: { status: 'success', data: [TODAY_C, TOMORROW, TODAY_B, TODAY_A] },
      now: NOW,
    });
    expect(view.kind === 'ready' && [view.items.map((item) => item.event.slug), view.more]).toEqual(
      [['a', 'b'], 1],
    );
  });

  it('hides when nothing is on today, while loading, or when switched off', () => {
    expect(
      homeEventsView({ enabled: true, events: { status: 'success', data: [TOMORROW] }, now: NOW }),
    ).toEqual({ kind: 'hidden' });
    expect(homeEventsView({ enabled: true, events: { status: 'pending' }, now: NOW })).toEqual({
      kind: 'hidden',
    });
    expect(
      homeEventsView({ enabled: false, events: { status: 'success', data: [TODAY_A] }, now: NOW }),
    ).toEqual({ kind: 'hidden' });
  });
});

describe('eventSheetView', () => {
  it('finds the event by its key, or by slug for a link without a day', () => {
    const events = { status: 'success' as const, data: [TODAY_A, TOMORROW] };
    expect(eventSheetView(events, 'd:2026-12-09', NOW)).toMatchObject({
      kind: 'ready',
      item: { date: '2026-12-09' },
    });
    expect(eventSheetView(events, 'a', NOW)).toMatchObject({
      kind: 'ready',
      item: { date: '2026-12-08' },
    });
  });

  it('says when the event is over or gone', () => {
    expect(eventSheetView({ status: 'success', data: [ENDED] }, 'e', NOW)).toEqual({
      kind: 'missing',
    });
    expect(eventSheetView({ status: 'pending' }, 'e', NOW)).toEqual({ kind: 'loading' });
  });
});

describe('eventsTodayDetail', () => {
  it('counts the events still on today', () => {
    expect(
      eventsTodayDetail({
        enabled: true,
        events: { status: 'success', data: [TODAY_A, TODAY_B, TOMORROW, ENDED] },
        now: NOW,
      }),
    ).toBe('2 today');
  });

  it('shows nothing with no events today, while loading or when switched off', () => {
    expect(
      eventsTodayDetail({
        enabled: true,
        events: { status: 'success', data: [TOMORROW] },
        now: NOW,
      }),
    ).toBeUndefined();
    expect(
      eventsTodayDetail({ enabled: true, events: { status: 'pending' }, now: NOW }),
    ).toBeUndefined();
    expect(
      eventsTodayDetail({
        enabled: false,
        events: { status: 'success', data: [TODAY_A] },
        now: NOW,
      }),
    ).toBeUndefined();
  });
});

describe('hallEventsView', () => {
  const kins = { ...TODAY_B, slug: 'kins', location_ids: ['kins'] };

  it('shows the picked day’s events at this hall only', () => {
    const view = hallEventsView({
      enabled: true,
      events: { status: 'success', data: [TODAY_A, kins, TOMORROW, ENDED] },
      locationId: 'j2',
      date: '2026-12-08',
      now: NOW,
    });
    expect(view.kind === 'ready' && view.items.map((item) => item.event.slug)).toEqual(['a']);
  });

  it('follows the week strip to another day', () => {
    const view = hallEventsView({
      enabled: true,
      events: { status: 'success', data: [TODAY_A, TOMORROW] },
      locationId: 'j2',
      date: '2026-12-09',
      now: NOW,
    });
    expect(view.kind === 'ready' && view.items.map((item) => item.event.slug)).toEqual(['d']);
  });

  it('is hidden when the hall has nothing that day or the place is unknown', () => {
    const events = { status: 'success' as const, data: [TODAY_A] };
    expect(
      hallEventsView({ enabled: true, events, locationId: 'kins', date: '2026-12-08', now: NOW }),
    ).toEqual({ kind: 'hidden' });
    expect(
      hallEventsView({ enabled: true, events, locationId: null, date: '2026-12-08', now: NOW }),
    ).toEqual({ kind: 'hidden' });
  });
});

describe('shortEventPlace', () => {
  it('drops a trailing Dining', () => {
    expect(shortEventPlace('J2 and Kins Dining')).toBe('J2 and Kins');
    expect(shortEventPlace('Cypress Bend Cafe')).toBe('Cypress Bend Cafe');
    expect(shortEventPlace(null)).toBeNull();
  });
});
