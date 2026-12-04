import { describe, expect, it } from 'vitest';
import {
  buildPlacePage,
  buildPlacePages,
  type PlaceRow,
  placeDescription,
  placeStructuredData,
  placeTitle,
  type TodayMenuRow,
} from './place-page';

const now = { date: '2026-12-04', day: 'friday' as const, time: 1200 };

const j2: PlaceRow = {
  id: 'j2',
  name: 'J2 Dining',
  colloquial_name: 'J2',
  description: 'On the second floor of Jester Center.',
  address: '201 E 21st St Austin, TX 78705',
  has_menus: true,
  force_close: false,
  regular_service_hours: {
    friday: { isClosed: false, timeRanges: [{ open: 700, close: 2100 }] },
    saturday: {
      isClosed: false,
      timeRanges: [
        { open: 900, close: 1400 },
        { open: 1630, close: 2359 },
      ],
    },
    sunday: { isClosed: true, timeRanges: [] },
  },
  meal_times: [{ name: 'Breakfast', start_time: 700, end_time: 1100 }],
  location_type: { name: 'Dining Hall' },
};

const menus: TodayMenuRow[] = [
  {
    location_id: 'j2',
    name: 'Breakfast',
    menu_category: [
      { title: 'Bakery', food_item: [{ name: 'Assorted Danish' }, { name: 'Muffin' }] },
      { title: 'Empty', food_item: [] },
    ],
  },
  { location_id: 'j2', name: 'Lunch', menu_category: [] },
  {
    location_id: 'kins',
    name: 'Lunch',
    menu_category: [{ title: 'Grill', food_item: [{ name: 'Burger' }] }],
  },
];

describe('buildPlacePage', () => {
  it('keeps only this place and drops empty meals and stations', () => {
    const page = buildPlacePage(j2, menus, now);
    expect(page?.meals).toEqual([
      {
        name: 'Breakfast',
        categories: [{ title: 'Bakery', dishes: ['Assorted Danish', 'Muffin'] }],
      },
    ]);
  });

  it('lists the week from Monday with leading zeros and marks today', () => {
    const page = buildPlacePage(j2, menus, now);
    expect(page?.todayHours).toBe('07:00 AM to 09:00 PM');
    expect(page?.week.map((day) => day.label)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
    expect(page?.week.find((day) => day.today)?.day).toBe('friday');
    expect(page?.week.find((day) => day.day === 'sunday')?.hours).toBe('Closed');
    expect(page?.mealTimes).toEqual([{ name: 'Breakfast', hours: '07:00 AM to 11:00 AM' }]);
  });

  it('shows today as closed when the place is force closed', () => {
    const page = buildPlacePage({ ...j2, force_close: true }, menus, now);
    expect(page?.todayHours).toBe('Closed today');
    expect(page?.week.find((day) => day.day === 'saturday')?.hours).toBe(
      '09:00 AM to 02:00 PM, 04:30 PM to 11:59 PM',
    );
  });

  it('skips rows without a name and duplicate slugs', () => {
    const pages = buildPlacePages([j2, { ...j2, id: 'copy' }, { ...j2, name: null }], menus, now);
    expect(pages.map((page) => page.slug)).toEqual(['j2-dining']);
  });
});

describe('place copy', () => {
  it('titles places with menus for menu searches', () => {
    const page = buildPlacePage(j2, menus, now);
    if (!page) throw new Error('missing page');
    expect(placeTitle(page)).toBe('J2 Dining Menu Today & Hours');
    expect(placeDescription(page)).toBe(
      "Today's menu at J2 Dining (J2): Assorted Danish and more. Hours for every day, meal times and nutrition.",
    );
  });

  it('titles places without menus for hours searches', () => {
    const page = buildPlacePage({ ...j2, has_menus: false, colloquial_name: null }, [], now);
    if (!page) throw new Error('missing page');
    expect(placeTitle(page)).toBe('J2 Dining Hours');
    expect(placeDescription(page)).toBe(
      'Hours for every day at J2 Dining on the UT Austin campus. Today: 07:00 AM to 09:00 PM.',
    );
  });
});

describe('placeStructuredData', () => {
  it('describes a dining hall with its address and opening hours', () => {
    const page = buildPlacePage(j2, menus, now);
    if (!page) throw new Error('missing page');
    const data = placeStructuredData(
      page,
      'https://utdining.app/place/j2-dining/',
      'https://utdining.app/menus/?place=j2-dining',
    );
    expect(data['@type']).toBe('Restaurant');
    expect(data.alternateName).toBe('J2');
    expect(data.address).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '201 E 21st St',
      addressLocality: 'Austin',
      addressRegion: 'TX',
      postalCode: '78705',
      addressCountry: 'US',
    });
    expect(data.openingHoursSpecification).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: 'https://schema.org/Friday',
        opens: '07:00',
        closes: '21:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: 'https://schema.org/Saturday',
        opens: '09:00',
        closes: '14:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: 'https://schema.org/Saturday',
        opens: '16:30',
        closes: '23:59',
      },
    ]);
  });
});
