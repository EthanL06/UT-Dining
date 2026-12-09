import type { DiningEventRow } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { planEventAlerts } from './eventAlerts';

const row = (overrides: Partial<DiningEventRow>): DiningEventRow => ({
  slug: 'late-night-breakfast-5',
  title: 'Late Night Breakfast',
  description: null,
  starts_at: '2026-12-08T22:00:00-06:00',
  ends_at: '2026-12-08T23:59:00-06:00',
  all_day: false,
  location_text: 'J2 and Kins Dining',
  location_ids: [],
  image_url: null,
  image_alt: null,
  source_url: 'https://housing.utexas.edu/events/late-night-breakfast-5',
  calendar_url: null,
  ...overrides,
});

describe('planEventAlerts', () => {
  it('alerts 30 minutes before an event starts and opens the event', () => {
    const [alert] = planEventAlerts([row({})], new Date('2026-12-08T12:00:00-06:00'));
    expect(alert).toEqual({
      id: 'event-alert:late-night-breakfast-5:2026-12-08',
      at: new Date('2026-12-08T21:30:00-06:00'),
      title: 'Late Night Breakfast starts in 30 minutes',
      body: '10:00 PM to 12:00 AM at J2 and Kins Dining.',
      data: {
        type: 'event-alert',
        audience: 'personal',
        redirect_url: '/event?key=late-night-breakfast-5%3A2026-12-08',
      },
    });
  });

  it('skips alerts whose time has passed', () => {
    expect(planEventAlerts([row({})], new Date('2026-12-08T21:45:00-06:00'))).toEqual([]);
  });

  it('alerts at 09:00 AM on each day of an all-day event', () => {
    const crawl = row({
      slug: 'coffee-crawl',
      title: 'Coffee Crawl',
      all_day: true,
      location_text: null,
      starts_at: '2026-09-02T00:00:00-05:00',
      ends_at: '2026-09-03T23:59:00-05:00',
    });
    expect(
      planEventAlerts([crawl], new Date('2026-09-01T12:00:00-05:00')).map((alert) => [
        alert.at.toISOString(),
        alert.title,
        alert.body,
      ]),
    ).toEqual([
      ['2026-09-02T14:00:00.000Z', 'Coffee Crawl is on today', 'All day.'],
      ['2026-09-03T14:00:00.000Z', 'Coffee Crawl is on today', 'All day.'],
    ]);
  });
});
