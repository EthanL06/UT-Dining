import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchEventLocations } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { foodEventVerdict } from './filter.ts';
import {
  EVENTS_LIST_URL,
  parseEventDateText,
  parseEventList,
  parseEventPage,
  parseGoogleLink,
} from './parse.ts';
import { planEvents } from './plan.ts';

const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8');

const LIST = fixture('events-list.html');
const EMPTY = fixture('events-empty.html');
const LNB = fixture('event-late-night-breakfast.html');

const PLACES = [
  { id: 'j2', name: 'J2 Dining' },
  { id: 'kins', name: 'Kins Dining' },
];

describe('parseEventList', () => {
  it('reads event links and the next page', () => {
    const list = parseEventList(LIST, `${EVENTS_LIST_URL}?page=0`);
    expect(list.events.map((event) => event.slug)).toEqual([
      'late-night-breakfast-5',
      'conchas-and-hot-chocolate-pop',
    ]);
    expect(list.events[0]).toMatchObject({
      title: 'Late Night Breakfast',
      url: 'https://housing.utexas.edu/events/late-night-breakfast-5',
    });
    expect(list.nextPage).toBe('https://housing.utexas.edu/events?page=1');
  });

  it('reads an empty list', () => {
    expect(parseEventList(EMPTY)).toEqual({ events: [], nextPage: null });
  });
});

describe('parseEventPage', () => {
  it('reads the details of an event page', () => {
    const detail = parseEventPage(LNB, 'late-night-breakfast-5');
    expect(detail).toMatchObject({
      title: 'Late Night Breakfast',
      status: 'Scheduled',
      startsAt: '2026-12-09T04:00:00.000Z',
      endsAt: '2026-12-09T05:59:00.000Z',
      allDay: false,
      locationText: 'J2 and Kins Dining',
      tags: [{ id: 157, name: 'Job Fair' }],
      sourceUrl: 'https://housing.utexas.edu/events/late-night-breakfast-5',
    });
    expect('error' in detail ? null : detail.imageUrl).toContain(
      'Late_Night_Breakfast_event_12.8.jpg',
    );
    expect('error' in detail ? null : detail.calendarUrl).toContain('/addtocal-augment/ics/');
  });

  it('reports a page without a readable date', () => {
    const broken = LNB.replace(/field--name-field-utevent-datetime/g, 'field--name-other');
    expect(parseEventPage(broken, 'x')).toEqual({ error: 'x: unreadable date ""' });
  });
});

describe('dates', () => {
  it('reads Google Calendar links in Central time', () => {
    expect(
      parseGoogleLink(
        'https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=America/Chicago&dates=20260701T110000/20260701T150000',
      ),
    ).toEqual({
      startsAt: '2026-07-01T16:00:00.000Z',
      endsAt: '2026-07-01T20:00:00.000Z',
      allDay: false,
    });
  });

  it.each([
    [
      'Tuesday, Dec. 8, 2026, 10 to 11:59 p.m.',
      '2026-12-09T04:00:00.000Z',
      '2026-12-09T05:59:00.000Z',
      false,
    ],
    ['Dec. 4, 2026, 2 to 4 p.m.', '2026-12-04T20:00:00.000Z', '2026-12-04T22:00:00.000Z', false],
    [
      'Wednesday, Oct. 28, 2026, 11 a.m. to 3 p.m.',
      '2026-10-28T16:00:00.000Z',
      '2026-10-28T20:00:00.000Z',
      false,
    ],
    [
      'Friday, Nov. 13, 2026, 10 a.m. to noon',
      '2026-11-13T16:00:00.000Z',
      '2026-11-13T18:00:00.000Z',
      false,
    ],
    ['Sept. 3 to 20, 2024, All Day', '2024-09-03T05:00:00.000Z', '2024-09-21T04:59:00.000Z', true],
  ])('%s', (text, startsAt, endsAt, allDay) => {
    expect(parseEventDateText(text)).toEqual({ startsAt, endsAt, allDay });
  });

  it('gives up on text it cannot read', () => {
    expect(parseEventDateText('Sometime soon')).toBeNull();
  });
});

describe('foodEventVerdict', () => {
  const base = { status: 'Scheduled', tags: [], locationIds: [] };
  it.each([
    [{ ...base, title: 'Late Night Breakfast', tags: [{ id: 157 }] }, 'keep'],
    [{ ...base, title: 'UT Farm Stand Market', tags: [{ id: 93 }] }, 'keep'],
    [{ ...base, title: 'Food Talk Friday: Game Pop-Up', locationIds: ['j2'] }, 'keep'],
    [{ ...base, title: 'Building Resilience with Dr. Justin Samuel' }, 'not-food'],
    [
      {
        ...base,
        title: 'University Housing and Dining Student Advisory Committee Meeting',
        locationIds: ['kins'],
      },
      'blocked',
    ],
    [{ ...base, title: 'Music on the Forty: Bedfashion' }, 'blocked'],
    [{ ...base, title: 'Coffee and Careers with Dr. Goodman' }, 'blocked'],
    [{ ...base, title: 'Friendsgiving', status: 'Canceled' }, 'cancelled'],
  ] as const)('%o', (event, verdict) => {
    expect(foodEventVerdict(event)).toBe(verdict);
  });
});

describe('planEvents', () => {
  const pages = (overrides: Record<string, string | Error> = {}) => {
    const map: Record<string, string | Error> = {
      [EVENTS_LIST_URL]: LIST.replace(/<nav class="pager"[\s\S]*<\/nav>/, ''),
      'https://housing.utexas.edu/events/late-night-breakfast-5': LNB,
      'https://housing.utexas.edu/events/conchas-and-hot-chocolate-pop': new Error('timeout'),
      ...overrides,
    };
    return async (url: string) => {
      const page = map[url];
      if (page === undefined) throw new Error(`unexpected ${url}`);
      if (page instanceof Error) throw page;
      return page;
    };
  };

  const run = (
    get: (url: string) => Promise<string>,
    now: string,
    stored: { slug: string; starts_at: string; ends_at: string }[] = [],
  ) =>
    planEvents({
      get,
      matchLocations: (text) => matchEventLocations(text, PLACES),
      verdict: foodEventVerdict,
      stored,
      now: new Date(now),
    });

  it('keeps upcoming food events with their places and reports pages it could not open', async () => {
    const plan = await run(pages(), '2026-12-08T12:00:00-06:00');
    expect(plan.kept).toHaveLength(1);
    expect(plan.kept[0]).toMatchObject({
      slug: 'late-night-breakfast-5',
      location_ids: ['j2', 'kins'],
    });
    expect(plan.problems).toEqual([
      'Could not open https://housing.utexas.edu/events/conchas-and-hot-chocolate-pop: timeout',
    ]);
  });

  it('removes events that ended over a day ago and future events UT took down', async () => {
    const plan = await run(pages({ [EVENTS_LIST_URL]: EMPTY }), '2026-12-10T12:00:00-06:00', [
      { slug: 'old', starts_at: '2026-12-08T10:00:00Z', ends_at: '2026-12-08T11:00:00Z' },
      { slug: 'yesterday', starts_at: '2026-12-09T22:00:00Z', ends_at: '2026-12-09T23:00:00Z' },
      { slug: 'taken-down', starts_at: '2026-12-12T10:00:00Z', ends_at: '2026-12-12T11:00:00Z' },
    ]);
    expect(plan.remove).toEqual(['old', 'taken-down']);
    expect(plan.problems).toEqual([]);
  });

  it('flags a list page that changed shape and keeps stored events', async () => {
    const plan = await run(
      pages({ [EVENTS_LIST_URL]: '<html><body>Maintenance</body></html>' }),
      '2026-12-08T12:00:00-06:00',
      [{ slug: 'future', starts_at: '2026-12-12T10:00:00Z', ends_at: '2026-12-12T11:00:00Z' }],
    );
    expect(plan.problems).toEqual([
      'The events list at https://housing.utexas.edu/events has no event list on it',
    ]);
    expect(plan.remove).toEqual([]);
  });
});
