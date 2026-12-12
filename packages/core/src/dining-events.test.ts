import { describe, expect, it } from 'vitest';
import {
  type DiningEventRow,
  eventDayLabel,
  formatEventEyebrow,
  formatEventRange,
  formatEventStatus,
  formatEventTimes,
  formatEventToday,
  groupEventsByDay,
  matchEventLocations,
  upcomingEventOccurrences,
} from './dining-events.ts';

const J2 = 'j2-id';
const KINS = 'kins-id';

const event = (overrides: Partial<DiningEventRow>): DiningEventRow => ({
  slug: 'late-night-breakfast-5',
  title: 'Late Night Breakfast',
  description: null,
  starts_at: '2026-12-08T22:00:00-06:00',
  ends_at: '2026-12-08T23:59:00-06:00',
  all_day: false,
  location_text: 'J2 and Kins Dining',
  location_ids: [J2, KINS],
  image_url: null,
  image_alt: null,
  source_url: 'https://housing.utexas.edu/events/late-night-breakfast-5',
  calendar_url: null,
  ...overrides,
});

describe('upcomingEventOccurrences', () => {
  it('keeps an event until it ends and drops it after', () => {
    const lnb = event({});
    expect(upcomingEventOccurrences([lnb], new Date('2026-12-08T23:30:00-06:00'))).toHaveLength(1);
    expect(upcomingEventOccurrences([lnb], new Date('2026-12-09T00:00:00-06:00'))).toHaveLength(0);
  });

  it('sorts by day, then start time', () => {
    const later = event({
      slug: 'b',
      starts_at: '2026-12-08T17:00:00-06:00',
      ends_at: '2026-12-08T18:00:00-06:00',
    });
    const earlier = event({
      slug: 'a',
      starts_at: '2026-12-08T14:00:00-06:00',
      ends_at: '2026-12-08T16:00:00-06:00',
    });
    const nextDay = event({
      slug: 'c',
      starts_at: '2026-12-09T09:00:00-06:00',
      ends_at: '2026-12-09T10:00:00-06:00',
    });
    const items = upcomingEventOccurrences(
      [nextDay, later, earlier],
      new Date('2026-12-08T08:00:00-06:00'),
    );
    expect(items.map((item) => item.event.slug)).toEqual(['a', 'b', 'c']);
  });

  it('shows an event that runs past midnight on the day it starts', () => {
    const late = event({ ends_at: '2026-12-09T01:00:00-06:00' });
    const items = upcomingEventOccurrences([late], new Date('2026-12-08T20:00:00-06:00'));
    expect(items.map((item) => item.date)).toEqual(['2026-12-08']);
  });

  it('keeps an event that runs past midnight under today until it ends', () => {
    const late = event({ ends_at: '2026-12-09T01:00:00-06:00' });
    const items = upcomingEventOccurrences([late], new Date('2026-12-09T00:15:00-06:00'));
    expect(items.map((item) => [item.date, item.key])).toEqual([
      ['2026-12-09', 'late-night-breakfast-5:2026-12-08'],
    ]);
    expect(upcomingEventOccurrences([late], new Date('2026-12-09T01:00:00-06:00'))).toHaveLength(0);
  });

  it('lists a multi-day all-day event once per day, starting today', () => {
    const crawl = event({
      slug: 'coffee-crawl',
      all_day: true,
      starts_at: '2026-09-02T00:00:00-05:00',
      ends_at: '2026-09-04T23:59:00-05:00',
    });
    const items = upcomingEventOccurrences([crawl], new Date('2026-09-03T10:00:00-05:00'));
    expect(items.map((item) => [item.date, formatEventTimes(item.times)])).toEqual([
      ['2026-09-03', 'All Day'],
      ['2026-09-04', 'All Day'],
    ]);
  });

  it('repeats the daily hours of a multi-day timed event', () => {
    const market = event({
      slug: 'market',
      starts_at: '2026-10-01T11:00:00-05:00',
      ends_at: '2026-10-02T15:00:00-05:00',
    });
    const items = upcomingEventOccurrences([market], new Date('2026-10-01T16:00:00-05:00'));
    expect(items.map((item) => [item.date, formatEventTimes(item.times)])).toEqual([
      ['2026-10-02', '11:00 AM to 03:00 PM'],
    ]);
  });

  it('ignores rows with broken times', () => {
    expect(
      upcomingEventOccurrences([event({ ends_at: 'soon' })], new Date('2026-12-08T08:00:00-06:00')),
    ).toEqual([]);
  });
});

describe('labels', () => {
  it('writes compact ranges, a live eyebrow and today lines', () => {
    const [late] = upcomingEventOccurrences([event({})], new Date('2026-12-08T08:00:00-06:00'));
    const [demo] = upcomingEventOccurrences(
      [event({ starts_at: '2026-12-08T17:00:00-06:00', ends_at: '2026-12-08T18:00:00-06:00' })],
      new Date('2026-12-08T08:00:00-06:00'),
    );
    const [lunch] = upcomingEventOccurrences(
      [event({ starts_at: '2026-12-08T11:00:00-06:00', ends_at: '2026-12-08T15:00:00-06:00' })],
      new Date('2026-12-08T08:00:00-06:00'),
    );
    expect(formatEventRange(late.times)).toBe('10:00 PM – 12:00 AM');
    expect(formatEventRange(demo.times)).toBe('05:00 – 06:00 PM');
    expect(formatEventEyebrow(lunch, new Date('2026-12-08T12:00:00-06:00'))).toBe(
      'Now · Until 03:00 PM',
    );
    expect(formatEventToday(late, new Date('2026-12-08T08:00:00-06:00'))).toBe(
      'Tonight · 10:00 PM',
    );
    expect(formatEventToday(lunch, new Date('2026-12-08T08:00:00-06:00'), { showEnd: true })).toBe(
      'Today · 11:00 AM to 03:00 PM',
    );
    expect(formatEventToday(lunch, new Date('2026-12-08T12:00:00-06:00'))).toBe(
      'Now until 03:00 PM',
    );
  });

  it('shows 11:59 PM as midnight with leading zeros', () => {
    const [item] = upcomingEventOccurrences([event({})], new Date('2026-12-08T08:00:00-06:00'));
    expect(formatEventTimes(item.times)).toBe('10:00 PM to 12:00 AM');
    expect(formatEventStatus(item, new Date('2026-12-08T22:30:00-06:00'))).toBe(
      'Now until 12:00 AM',
    );
    expect(formatEventStatus(item, new Date('2026-12-08T21:00:00-06:00'))).toBe(
      '10:00 PM to 12:00 AM',
    );
  });

  it('names today, tomorrow and later days', () => {
    expect(eventDayLabel('2026-12-08', '2026-12-08')).toBe('Today');
    expect(eventDayLabel('2026-12-09', '2026-12-08')).toBe('Tomorrow');
    expect(eventDayLabel('2026-12-11', '2026-12-08')).toBe('Friday, Dec 11');
  });

  it('groups by day with a weekday and day number', () => {
    const a = event({ slug: 'a' });
    const b = event({
      slug: 'b',
      starts_at: '2026-12-10T12:00:00-06:00',
      ends_at: '2026-12-10T13:00:00-06:00',
    });
    const items = upcomingEventOccurrences([a, b], new Date('2026-12-08T08:00:00-06:00'));
    expect(
      groupEventsByDay(items, '2026-12-08').map(({ label, weekday, day }) => ({
        label,
        weekday,
        day,
      })),
    ).toEqual([
      { label: 'Today', weekday: 'TUE', day: '8' },
      { label: 'Thursday, Dec 10', weekday: 'THU', day: '10' },
    ]);
  });
});

describe('matchEventLocations', () => {
  const places = [
    { id: J2, name: 'J2 Dining' },
    { id: KINS, name: 'Kins Dining' },
    { id: 'jcl', name: 'Jester City Limits' },
    { id: 'java', name: 'Jester Java' },
    { id: 'market', name: 'Kin’s Market' },
    { id: 'cypress', name: 'Cypress Bend Café' },
    { id: 'atom', name: 'Up and Atom' },
  ];

  it.each([
    ['J2 and Kins Dining', [J2, KINS]],
    ['J2 Dining & Kins Dining', [J2, KINS]],
    ['Jester City Limits and Kins Dining', ['jcl', KINS]],
    ["Jester Java, Kin's Market and Cypress Bend Cafe", ['java', 'market', 'cypress']],
    ['J2 Dining (Glass room near the pizza line)', [J2]],
    ['Kins Dining Entrance', [KINS]],
    ['Outside Jester Java', ['java']],
    ['Gregory Gym Plaza', []],
    ['Up and Atom', ['atom']],
    ['Kinsolving Hall Lobby', []],
    [null, []],
  ])('%s', (text, ids) => {
    expect(matchEventLocations(text, places)).toEqual(ids);
  });
});
