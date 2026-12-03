import { describe, expect, it } from 'vitest';

import {
  type ArchiveDay,
  type ArchiveDish,
  addDaysToKey,
  archiveDatesFromTree,
  datesInRange,
  datesManifestFromTree,
  EXPORT_COLUMNS,
  parseDatesManifest,
  rowsFromArchiveDay,
  rowsFromMenuDay,
  rowsFromWaybackDay,
  toCsv,
  toJson,
  type WaybackDay,
  waybackDatesFromTree,
} from './menu-export.ts';
import type { MenuDay } from './menu-view.ts';

const day: MenuDay = {
  date: '2026-12-02',
  places: {
    kins: [
      {
        meal: 'Lunch',
        sections: [
          {
            title: 'Comfort Table',
            foods: [
              {
                id: '9',
                name: 'Rosemary Chicken',
                nutrition: { calories: '250', protein: '33.8g' },
                flags: { halal: true, soy: true },
              },
            ],
          },
        ],
      },
    ],
    j2: [
      {
        meal: 'Breakfast',
        sections: [
          {
            title: 'Bakery',
            foods: [{ id: '1', name: 'Muffin, "Orange"', nutrition: null, flags: null }],
          },
        ],
      },
      {
        meal: 'Lunch',
        sections: [
          {
            title: 'Pasta',
            foods: [
              {
                id: '2',
                name: 'Turkey Meatballs',
                nutrition: { calories: '181', serving_size: '4 oz' },
                flags: { soy: true, vegan: false },
              },
            ],
          },
        ],
      },
    ],
  },
};

const names = { j2: 'J2 Dining', kins: 'Kins Dining' };

describe('rowsFromMenuDay', () => {
  it('lists every food by place name, meal and section', () => {
    const rows = rowsFromMenuDay(day, names);
    expect(rows.map((row) => [row.location, row.meal, row.food])).toEqual([
      ['J2 Dining', 'Breakfast', 'Muffin, "Orange"'],
      ['J2 Dining', 'Lunch', 'Turkey Meatballs'],
      ['Kins Dining', 'Lunch', 'Rosemary Chicken'],
    ]);
    expect(rows[1]).toMatchObject({
      date: '2026-12-02',
      category: 'Pasta',
      serving_size: '4 oz',
      calories: '181',
      protein: null,
      soy: true,
      vegan: false,
      milk: null,
    });
  });

  it('narrows to one place and meal', () => {
    const rows = rowsFromMenuDay(day, names, { placeIds: ['j2'], meal: 'Lunch' });
    expect(rows.map((row) => row.food)).toEqual(['Turkey Meatballs']);
  });
});

describe('rowsFromArchiveDay', () => {
  const archive: ArchiveDay = {
    date: '2026-11-28',
    menus: [
      {
        location: 'J2 Dining',
        location_id: 'j2',
        meal: 'Lunch',
        categories: [
          {
            name: 'Mezze',
            items: [
              { dish_id: 'abc', name: 'Hummus' },
              { dish_id: 'gone', name: 'Pita' },
            ],
          },
        ],
      },
      { location: 'Kins Dining', location_id: 'kins', meal: 'Lunch', categories: [] },
    ],
  };
  const dishes = new Map<string, ArchiveDish>([
    [
      'abc',
      { id: 'abc', nutrition: { calories: '74' }, allergens: { sesame_seeds: true, vegan: true } },
    ],
  ]);

  it('joins dishes and keeps rows for dishes it cannot find', () => {
    const rows = rowsFromArchiveDay(archive, dishes, new Set(['j2']));
    expect(rows.map((row) => [row.food, row.calories, row.sesame_seeds])).toEqual([
      ['Hummus', '74', true],
      ['Pita', null, null],
    ]);
  });
});

describe('toCsv and toJson', () => {
  it('writes a header and quotes cells that need it', () => {
    const csv = toCsv(rowsFromMenuDay(day, names, { placeIds: ['j2'], meal: 'Breakfast' }));
    const [header, line] = csv.trimEnd().split('\r\n');
    expect(header).toBe(EXPORT_COLUMNS.join(','));
    expect(line.startsWith('2026-12-02,J2 Dining,Breakfast,Bakery,"Muffin, ""Orange"""')).toBe(
      true,
    );
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('writes JSON rows', () => {
    const rows = rowsFromMenuDay(day, names, { placeIds: ['kins'] });
    expect(JSON.parse(toJson(rows))).toEqual(rows);
  });
});

describe('dates', () => {
  it('reads archive dates from repository paths', () => {
    expect(
      archiveDatesFromTree([
        'menus/2026/2026-11-28.json',
        'menus/2026/2026-11-28.csv',
        'menus/2025/2025-07-27.json',
        'dishes.json',
      ]),
    ).toEqual(['2025-07-27', '2026-11-28']);
  });

  it('reads Wayback dates apart from full days', () => {
    const paths = [
      'archive/wayback/2024/2024-08-26.json',
      'archive/wayback/2024/2024-08-26.csv',
      'archive/wayback/2023/2023-11-26.json',
      'menus/2025/2025-07-27.json',
    ];
    expect(waybackDatesFromTree(paths)).toEqual(['2023-11-26', '2024-08-26']);
    expect(archiveDatesFromTree(paths)).toEqual(['2025-07-27']);
  });

  it('builds and reads the dates manifest', () => {
    const manifest = datesManifestFromTree([
      'menus/2026/2026-11-28.json',
      'archive/wayback/2024/2024-08-26.json',
      'menus/2025/2025-07-27.json',
      'dishes.json',
    ]);
    expect(manifest).toEqual({ menus: ['2025-07-27', '2026-11-28'], wayback: ['2024-08-26'] });
    expect(parseDatesManifest(JSON.parse(JSON.stringify(manifest)))).toEqual(manifest);
    expect(parseDatesManifest({ menus: ['2026-11-28', '2025-07-27'] })).toEqual({
      menus: ['2025-07-27', '2026-11-28'],
      wayback: [],
    });
    expect(parseDatesManifest({ menus: [] })).toBeNull();
    expect(parseDatesManifest({ menus: ['soon'] })).toBeNull();
    expect(parseDatesManifest('<html>')).toBeNull();
  });

  it('lists days in a range and adds days', () => {
    expect(datesInRange('2026-02-27', '2026-03-02')).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
    expect(datesInRange('2026-03-02', '2026-03-01')).toEqual([]);
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('rowsFromWaybackDay', () => {
  const wayback: WaybackDay = {
    date: '2025-04-20',
    menus: [
      {
        location: 'Kins Dining',
        location_id: 'kins',
        meal: 'Breakfast',
        categories: [
          {
            name: 'Plant Powered',
            items: [
              { name: 'Chimichurri Tofu Scramble', flags: ['soy', 'vegan', 'sparkles'] },
              { name: 'Banana', flags: [] },
            ],
          },
        ],
      },
      {
        location: 'Jester Dining: J2 & JCL',
        location_id: null,
        meal: 'Lunch',
        categories: [{ name: 'Grill', items: [{ name: 'Burger', flags: ['beef'] }] }],
      },
    ],
  };

  it('keeps names and icons and leaves nutrition empty', () => {
    const rows = rowsFromWaybackDay(wayback);
    expect(rows.map((row) => row.food)).toEqual(['Chimichurri Tofu Scramble', 'Banana', 'Burger']);
    expect(rows[0]).toMatchObject({ soy: true, vegan: true, milk: null, calories: null });
    expect(rows[1]).toMatchObject({ soy: null, vegan: null });
    expect(rows[2]).toMatchObject({ location: 'Jester Dining: J2 & JCL', beef: true });
  });

  it('drops menus without a known place when places are picked', () => {
    expect(rowsFromWaybackDay(wayback, new Set(['kins'])).map((row) => row.food)).toEqual([
      'Chimichurri Tofu Scramble',
      'Banana',
    ]);
  });
});
