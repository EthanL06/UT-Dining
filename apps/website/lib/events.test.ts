import type { DiningEventRow } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { buildEventDays } from './events';

const event = (overrides: Partial<DiningEventRow>): DiningEventRow => ({
  slug: 'late-night-breakfast-5',
  title: 'Late Night Breakfast',
  description: 'Pancakes before finals.',
  starts_at: '2026-12-08T22:00:00-06:00',
  ends_at: '2026-12-08T23:59:00-06:00',
  all_day: false,
  location_text: 'J2 Dining',
  location_ids: ['j2'],
  image_url: 'https://housing.utexas.edu/lnb.jpg',
  image_alt: 'Pancakes',
  source_url: 'https://housing.utexas.edu/events/late-night-breakfast-5',
  calendar_url: 'https://housing.utexas.edu/lnb.ics',
  ...overrides,
});

const places = [
  { id: 'j2', name: 'J2 Dining', has_menus: true },
  { id: 'farm', name: 'UT Farm Stand', has_menus: false },
];

describe('buildEventDays', () => {
  it('groups upcoming events by day with times and place links', () => {
    const days = buildEventDays(
      [
        event({}),
        event({
          slug: 'farm-stand',
          title: 'Farm Stand',
          starts_at: '2026-12-09T10:00:00-06:00',
          ends_at: '2026-12-09T14:00:00-06:00',
          location_ids: ['farm'],
          image_url: null,
        }),
      ],
      places,
      new Date('2026-12-08T20:00:00-06:00'),
    );
    expect(days.map((day) => [day.label, day.weekday, day.day])).toEqual([
      ['Today', 'TUE', '8'],
      ['Tomorrow', 'WED', '9'],
    ]);
    expect(days[0]?.cards[0]).toMatchObject({
      title: 'Late Night Breakfast',
      times: '10:00 PM to 12:00 AM',
      places: [{ name: 'J2 Dining', href: '/place/j2-dining/' }],
      locationText: null,
      image: { url: 'https://housing.utexas.edu/lnb.jpg', alt: 'Pancakes' },
    });
    expect(days[1]?.cards[0]).toMatchObject({
      places: [{ name: 'UT Farm Stand', href: null }],
      image: null,
    });
  });

  it('drops events that already ended and keeps UT location text when no place matches', () => {
    const days = buildEventDays(
      [
        event({}),
        event({
          slug: 'coffee',
          title: 'Coffee Crawl',
          starts_at: '2026-12-10T00:00:00-06:00',
          ends_at: '2026-12-10T23:59:00-06:00',
          all_day: true,
          location_text: 'Gregory Gym Plaza',
          location_ids: [],
        }),
      ],
      places,
      new Date('2026-12-09T09:00:00-06:00'),
    );
    expect(days).toHaveLength(1);
    expect(days[0]?.cards[0]).toMatchObject({
      times: 'All Day',
      places: [],
      locationText: 'Gregory Gym Plaza',
    });
  });
});
