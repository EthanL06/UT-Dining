import { describe, expect, it } from 'vitest';
import {
  buildPlacePage,
  buildPlacePages,
  hourRanges,
  mealPreviews,
  menusStructuredData,
  nearbyPlaces,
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
  latitude: 30.2827,
  longitude: -97.7371,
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
  it('describes a dining hall with its address, hours and breadcrumbs', () => {
    const page = buildPlacePage(j2, menus, now);
    if (!page) throw new Error('missing page');
    const url = 'https://utdining.app/place/j2-dining/';
    const data = placeStructuredData(page, url, 'https://utdining.app/menus/?place=j2-dining', [
      { name: 'Menus', url: 'https://utdining.app/menus/' },
      { name: 'J2 Dining', url },
    ]);
    const [place, breadcrumbs] = data['@graph'];
    expect(place).toMatchObject({
      '@type': 'Restaurant',
      alternateName: 'J2',
      geo: { '@type': 'GeoCoordinates', latitude: 30.2827, longitude: -97.7371 },
      address: {
        '@type': 'PostalAddress',
        streetAddress: '201 E 21st St',
        addressLocality: 'Austin',
        addressRegion: 'TX',
        postalCode: '78705',
        addressCountry: 'US',
      },
      openingHoursSpecification: [
        { dayOfWeek: 'https://schema.org/Friday', opens: '07:00', closes: '21:00' },
        { dayOfWeek: 'https://schema.org/Saturday', opens: '09:00', closes: '14:00' },
        { dayOfWeek: 'https://schema.org/Saturday', opens: '16:30', closes: '23:59' },
      ],
    });
    expect(breadcrumbs).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Menus', item: 'https://utdining.app/menus/' },
        { '@type': 'ListItem', position: 2, name: 'J2 Dining', item: url },
      ],
    });
  });
});

describe('menusStructuredData', () => {
  it('lists every place page in order', () => {
    const pages = buildPlacePages(
      [j2, { ...j2, id: 'cafe', name: 'Cafe', has_menus: false }],
      menus,
      now,
    );
    const data = menusStructuredData(
      pages,
      'https://utdining.app/menus/',
      'Menus',
      'Every menu',
      (page) => `https://utdining.app/place/${page.slug}/`,
    );
    expect(data).toMatchObject({
      '@type': 'CollectionPage',
      url: 'https://utdining.app/menus/',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: 2,
        itemListElement: [
          {
            position: 1,
            name: 'J2 Dining Menu Today & Hours',
            url: 'https://utdining.app/place/j2-dining/',
          },
          { position: 2, name: 'Cafe Hours', url: 'https://utdining.app/place/cafe/' },
        ],
      },
    });
  });
});

describe('mealPreviews', () => {
  it('leads with one dish from each station and counts the rest', () => {
    const meals = [
      {
        name: 'Lunch',
        categories: [
          { title: 'Grill', dishes: ['Burger', 'Fries', 'Hot Dog'] },
          { title: 'Pasta', dishes: ['Penne', 'Fries'] },
          { title: 'Salad', dishes: ['Caesar'] },
        ],
      },
      { name: 'Dinner', categories: [{ title: 'Grill', dishes: ['Burger'] }] },
    ];
    expect(mealPreviews({ meals }, 4)).toEqual([
      { meal: 'Lunch', dishes: ['Burger', 'Penne', 'Caesar', 'Fries'], more: 1 },
      { meal: 'Dinner', dishes: ['Burger'], more: 0 },
    ]);
  });
});

describe('nearbyPlaces', () => {
  it('lists the closest other places first and skips places without a pin', () => {
    const rows: PlaceRow[] = [
      j2,
      { ...j2, id: 'jcl', name: 'JCL Dining', latitude: 30.2828, longitude: -97.7372 },
      { ...j2, id: 'kins', name: 'Kins Dining', latitude: 30.2905, longitude: -97.7404 },
      { ...j2, id: 'far', name: 'Far Cafe', latitude: 30.3, longitude: -97.75 },
      { ...j2, id: 'nopin', name: 'No Pin', latitude: null, longitude: null },
    ];
    const pages = buildPlacePages(rows, [], now);
    const [first] = pages;
    if (!first) throw new Error('missing page');
    expect(nearbyPlaces(first, pages, 2).map((page) => page.name)).toEqual([
      'JCL Dining',
      'Kins Dining',
    ]);
  });
});

describe('hourRanges', () => {
  it('splits several windows so each stays on one line', () => {
    expect(hourRanges('06:30 AM to 10:00 AM, 05:00 PM to 10:00 PM')).toEqual([
      '06:30 AM to 10:00 AM',
      '05:00 PM to 10:00 PM',
    ]);
    expect(hourRanges('Closed today')).toEqual(['Closed today']);
  });
});
