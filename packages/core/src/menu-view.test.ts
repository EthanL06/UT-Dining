import { describe, expect, it } from 'vitest';

import {
  ALLERGEN_KEYS,
  activeFilterCount,
  applyMenuQuery,
  DEFAULT_MENU_SORT,
  DIET_KEYS,
  foodFlagLabel,
  MENU_SORT_OPTIONS,
  type MenuDay,
  type MenuQuery,
  type MenuSection,
  matchesSearch,
  menuPaneView,
  NO_MENU_FILTERS,
  nutrientAmount,
  parseMenuDay,
  pickDefaultMeal,
  SORT_OPTIONS,
  searchMenuDay,
  sortLabel,
} from './menu-view.ts';

const rawFood = (id: number, name: string, protein: string | null, flags = {}) => ({
  id,
  name,
  link: '',
  nutrition: { calories: '100', protein, serving_size: '4 oz', ingredients: 'Stuff' },
  allergens: { vegan: false, vegetarian: false, milk: false, ...flags },
});

const raw = [
  {
    id: 2,
    date: '2026-12-02',
    name: 'Lunch',
    location_id: 'j2',
    menu_category: [
      {
        title: 'Action Station',
        food_item: [
          rawFood(1, 'Mediterranean Chicken', '16.9g'),
          rawFood(2, 'Feta Cheese', '5g', { vegetarian: true, milk: true }),
          rawFood(3, 'Moroccan Chickpea Tagine', '2.9g', { vegan: true }),
        ],
      },
      { title: 'Empty', food_item: [] },
    ],
  },
  {
    id: 1,
    date: '2026-12-02',
    name: 'Breakfast',
    location_id: 'j2',
    menu_category: [{ title: 'Bakery', food_item: [rawFood(4, 'Orange Muffin', null)] }],
  },
  { id: 3, date: '2026-12-01', name: 'Dinner', location_id: 'kins', menu_category: [] },
  { id: 4, date: '2026-12-02', name: 'Dinner', location_id: 'kins', menu_category: [] },
  'junk',
];

const day: MenuDay = parseMenuDay('2026-12-02', raw);

const query = (overrides: Partial<MenuQuery> = {}): MenuQuery => ({
  filters: NO_MENU_FILTERS,
  sort: DEFAULT_MENU_SORT,
  search: '',
  favorites: new Set(),
  mealPlan: new Set(),
  ...overrides,
});

const names = (sections: MenuSection[]) =>
  sections.flatMap((section) => section.foods.map((food) => food.name));

describe('parseMenuDay', () => {
  it('keeps only the day, drops empty sections and menus, and orders meals', () => {
    expect(Object.keys(day.places)).toEqual(['j2']);
    expect(day.places.j2.map((meal) => meal.meal)).toEqual(['Breakfast', 'Lunch']);
    expect(day.places.j2[1].sections.map((section) => section.title)).toEqual(['Action Station']);
    expect(day.places.j2[1].sections[0].foods[0]).toMatchObject({
      id: '1',
      name: 'Mediterranean Chicken',
      nutrition: { protein: '16.9g', serving_size: '4 oz' },
      flags: { vegan: false },
    });
  });

  it('returns no places for a non-array', () => {
    expect(parseMenuDay('2026-12-02', null).places).toEqual({});
  });
});

describe('food flag labels', () => {
  it('names every allergen and diet', () => {
    for (const key of [...ALLERGEN_KEYS, ...DIET_KEYS]) expect(foodFlagLabel(key)).not.toBe('');
    expect(foodFlagLabel('sesame_seeds')).toBe('Sesame');
    expect(foodFlagLabel('vegetarian')).toBe('Vegetarian');
  });
});

describe('sort options', () => {
  it('labels every sort and keeps the website to its five', () => {
    expect(sortLabel('total_sugars')).toBe('Sugar');
    expect(SORT_OPTIONS).toHaveLength(9);
    expect(MENU_SORT_OPTIONS.map((option) => option.by)).toEqual([
      'menu',
      'protein',
      'calories',
      'total_carbohydrates',
      'total_fat',
    ]);
  });
});

describe('nutrientAmount', () => {
  it('reads numbers with units and halves less-than values', () => {
    expect(nutrientAmount('16.9g')).toBe(16.9);
    expect(nutrientAmount('1,115.5mg')).toBe(1115.5);
    expect(nutrientAmount('<1g')).toBe(0.5);
    expect(nutrientAmount(null)).toBeNull();
    expect(nutrientAmount('n/a')).toBeNull();
    expect(nutrientAmount('1.5 g')).toBe(1.5);
    expect(nutrientAmount('1,200')).toBe(1200);
    expect(nutrientAmount('')).toBeNull();
    expect(nutrientAmount('--')).toBeNull();
  });
});

describe('applyMenuQuery', () => {
  const sections = day.places.j2[1].sections;

  it('keeps menu order with no filters', () => {
    expect(names(applyMenuQuery(sections, query()))).toEqual([
      'Mediterranean Chicken',
      'Feta Cheese',
      'Moroccan Chickpea Tagine',
    ]);
  });

  it('hides allergens and treats vegan as vegetarian', () => {
    const filters = {
      ...NO_MENU_FILTERS,
      avoid: ['milk' as const],
      diets: ['vegetarian' as const],
    };
    expect(names(applyMenuQuery(sections, query({ filters })))).toEqual([
      'Moroccan Chickpea Tagine',
    ]);
  });

  it('filters by favorites and meal plan', () => {
    const favorites = new Set(['Feta Cheese']);
    expect(
      names(
        applyMenuQuery(
          sections,
          query({ filters: { ...NO_MENU_FILTERS, favoritesOnly: true }, favorites }),
        ),
      ),
    ).toEqual(['Feta Cheese']);
    expect(
      names(
        applyMenuQuery(
          sections,
          query({ filters: { ...NO_MENU_FILTERS, mealPlanOnly: true }, mealPlan: new Set(['3']) }),
        ),
      ),
    ).toEqual(['Moroccan Chickpea Tagine']);
  });

  it('sorts into one section by a nutrient', () => {
    const sorted = applyMenuQuery(sections, query({ sort: { by: 'protein', direction: 'asc' } }));
    expect(sorted.map((section) => section.title)).toEqual(['Lowest Protein']);
    expect(names(sorted)).toEqual([
      'Moroccan Chickpea Tagine',
      'Feta Cheese',
      'Mediterranean Chicken',
    ]);
  });

  it('puts foods without the nutrient last', () => {
    const muffins = day.places.j2[0].sections;
    const sorted = applyMenuQuery(
      [...muffins, ...sections],
      query({ sort: { by: 'protein', direction: 'desc' } }),
    );
    expect(names(sorted).at(-1)).toBe('Orange Muffin');
  });
});

describe('matchesSearch', () => {
  it('matches every word in any order, ignoring case and accents', () => {
    expect(matchesSearch('Mediterranean Chicken', 'chick med')).toBe(true);
    expect(matchesSearch('Jalapeño Poppers', 'jalapeno')).toBe(true);
    expect(matchesSearch('Feta Cheese', 'chicken')).toBe(false);
    expect(matchesSearch('Anything', '  ')).toBe(true);
  });
});

describe('menuPaneView', () => {
  it('shows loading and error as their own states', () => {
    expect(
      menuPaneView({ day: { status: 'loading' }, placeId: 'j2', meal: null, query: query() }),
    ).toEqual({ kind: 'loading' });
    expect(
      menuPaneView({ day: { status: 'error' }, placeId: 'j2', meal: null, query: query() }),
    ).toEqual({ kind: 'error' });
  });

  it('says no menu when the place has none that day', () => {
    expect(
      menuPaneView({
        day: { status: 'ready', value: day },
        placeId: 'kins',
        meal: null,
        query: query(),
      }),
    ).toEqual({ kind: 'no-menu', placesWithMenus: ['j2'] });
  });

  it('falls back to the first meal and lists every meal', () => {
    const view = menuPaneView({
      day: { status: 'ready', value: day },
      placeId: 'j2',
      meal: 'Dinner',
      query: query(),
    });
    expect(view).toMatchObject({ kind: 'ready', meal: 'Breakfast', meals: ['Breakfast', 'Lunch'] });
  });

  it('tells filters hiding everything apart from an empty menu', () => {
    const view = menuPaneView({
      day: { status: 'ready', value: day },
      placeId: 'j2',
      meal: 'Lunch',
      query: query({ search: 'pizza' }),
    });
    expect(view).toEqual({
      kind: 'no-matches',
      meal: 'Lunch',
      meals: ['Breakfast', 'Lunch'],
      hidden: 3,
    });
  });
});

describe('searchMenuDay', () => {
  it('finds foods across places and meals', () => {
    expect(
      searchMenuDay(day, 'chick').map((hit) => [hit.placeId, hit.meal, hit.food.name]),
    ).toEqual([
      ['j2', 'Lunch', 'Mediterranean Chicken'],
      ['j2', 'Lunch', 'Moroccan Chickpea Tagine'],
    ]);
    expect(searchMenuDay(day, '')).toEqual([]);
  });
});

describe('pickDefaultMeal', () => {
  const times = [
    { name: 'Breakfast', start_time: 700, end_time: 1100 },
    { name: 'Lunch', start_time: 1100, end_time: 1630 },
    { name: 'Dinner', start_time: 1630, end_time: 2200 },
  ];
  const meals = ['Breakfast', 'Lunch', 'Dinner'];

  it('picks the meal being served, the next one, or the last one', () => {
    expect(pickDefaultMeal(meals, times, 1200)).toBe('Lunch');
    expect(pickDefaultMeal(meals, times, 600)).toBe('Breakfast');
    expect(pickDefaultMeal(meals, times, 2300)).toBe('Dinner');
  });

  it('picks the first meal on other days or without meal times', () => {
    expect(pickDefaultMeal(meals, times, null)).toBe('Breakfast');
    expect(pickDefaultMeal(meals, null, 1200)).toBe('Breakfast');
    expect(pickDefaultMeal([], times, 1200)).toBeNull();
  });
});

describe('activeFilterCount', () => {
  it('counts every filter and a sort', () => {
    expect(activeFilterCount(NO_MENU_FILTERS, DEFAULT_MENU_SORT)).toBe(0);
    expect(
      activeFilterCount(
        { avoid: ['milk', 'egg'], diets: ['vegan'], favoritesOnly: true, mealPlanOnly: false },
        { by: 'protein', direction: 'desc' },
      ),
    ).toBe(5);
  });
});
