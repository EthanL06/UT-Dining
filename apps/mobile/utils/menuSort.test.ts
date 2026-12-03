import { describe, expect, it } from 'vitest';

import type { FoodItem } from '~/services/database/types';

import {
  DEFAULT_MENU_SORT,
  defaultDirection,
  isSorting,
  type MenuSort,
  nutrientAmount,
  parseMenuSort,
  sortFoods,
  sortHeading,
  sortMenu,
  sortSummary,
} from './menuSort';

const food = (
  name: string,
  calories: string | null,
  protein: string | null,
  extra: Record<string, string> = {},
): FoodItem =>
  ({ name, link: '', nutrition: { calories, protein, ...extra } }) as unknown as FoodItem;

const items = [
  food('Salad', '120', '3g', { total_sugars: '6g' }),
  food('Chicken', '240', '31g', { total_sugars: '0g' }),
  food('Mystery', null, null),
  food('Water', '0', '0g', { total_sugars: '0g' }),
  food('Steak', '400', '34g', { total_sugars: '1g' }),
  food('Eggs', '140', '12g', { total_sugars: '<1g' }),
];

const names = (result: FoodItem[]) => result.map((item) => item.name);
const sort = (overrides: Partial<MenuSort>): MenuSort => ({ ...DEFAULT_MENU_SORT, ...overrides });
const sorted = (overrides: Partial<MenuSort>, favorites: string[] = []) =>
  names(sortFoods(items, sort(overrides), (item) => item, new Set(favorites)));

describe('nutrientAmount', () => {
  it('reads grams and plain numbers', () => {
    expect(nutrientAmount('12g')).toBe(12);
    expect(nutrientAmount('1.5 g')).toBe(1.5);
    expect(nutrientAmount('1,200')).toBe(1200);
    expect(nutrientAmount('240')).toBe(240);
  });

  it('counts less than amounts as half', () => {
    expect(nutrientAmount('<1g')).toBe(0.5);
  });

  it('returns null when there is no number', () => {
    expect(nutrientAmount(null)).toBeNull();
    expect(nutrientAmount(undefined)).toBeNull();
    expect(nutrientAmount('')).toBeNull();
    expect(nutrientAmount('--')).toBeNull();
  });
});

describe('sortFoods', () => {
  it('keeps the menu order by default', () => {
    expect(sorted({})).toEqual(names(items));
  });

  it('puts the most protein first and missing nutrition last', () => {
    expect(sorted({ by: 'protein', direction: 'desc' })).toEqual([
      'Steak',
      'Chicken',
      'Eggs',
      'Salad',
      'Water',
      'Mystery',
    ]);
  });

  it('keeps missing nutrition last in either direction', () => {
    expect(sorted({ by: 'calories', direction: 'asc' })).toEqual([
      'Water',
      'Salad',
      'Eggs',
      'Chicken',
      'Steak',
      'Mystery',
    ]);
    expect(sorted({ by: 'calories', direction: 'desc' })).toEqual([
      'Steak',
      'Chicken',
      'Eggs',
      'Salad',
      'Water',
      'Mystery',
    ]);
  });

  it('sorts any nutrient', () => {
    expect(sorted({ by: 'total_sugars', direction: 'asc' })).toEqual([
      'Chicken',
      'Water',
      'Eggs',
      'Steak',
      'Salad',
      'Mystery',
    ]);
  });

  it('sorts by name both ways', () => {
    expect(sorted({ by: 'name', direction: 'asc' })).toEqual([
      'Chicken',
      'Eggs',
      'Mystery',
      'Salad',
      'Steak',
      'Water',
    ]);
    expect(sorted({ by: 'name', direction: 'desc' })[0]).toBe('Water');
  });

  it('puts favorites on top, then the chosen order', () => {
    expect(sorted({ favoritesFirst: true }, ['Water', 'Salad'])).toEqual([
      'Salad',
      'Water',
      'Chicken',
      'Mystery',
      'Steak',
      'Eggs',
    ]);
    expect(sorted({ by: 'protein', direction: 'desc', favoritesFirst: true }, ['Salad'])).toEqual([
      'Salad',
      'Steak',
      'Chicken',
      'Eggs',
      'Water',
      'Mystery',
    ]);
  });

  it('keeps ties in menu order', () => {
    const tied = [food('A', '100', '10g'), food('B', '100', '10g'), food('C', '100', '10g')];
    expect(names(sortFoods(tied, sort({ by: 'protein' }), (item) => item))).toEqual([
      'A',
      'B',
      'C',
    ]);
  });
});

describe('sort settings', () => {
  it('sorts only when a nutrient, name or favorites is chosen', () => {
    expect(isSorting(DEFAULT_MENU_SORT)).toBe(false);
    expect(isSorting(sort({ direction: 'asc' }))).toBe(false);
    expect(isSorting(sort({ by: 'dietary_fiber' }))).toBe(true);
    expect(isSorting(sort({ favoritesFirst: true }))).toBe(true);
  });

  it('starts each nutrient in the direction people usually want', () => {
    expect(defaultDirection('protein')).toBe('desc');
    expect(defaultDirection('dietary_fiber')).toBe('desc');
    expect(defaultDirection('sodium')).toBe('asc');
    expect(defaultDirection('name')).toBe('asc');
  });

  it('reads saved sorts and falls back to menu order', () => {
    expect(parseMenuSort(undefined)).toEqual(DEFAULT_MENU_SORT);
    expect(parseMenuSort('protein')).toEqual(DEFAULT_MENU_SORT);
    expect(parseMenuSort({ by: 'carbs' })).toEqual(DEFAULT_MENU_SORT);
    expect(parseMenuSort({ by: 'sodium', perCalorie: true })).toEqual({
      by: 'sodium',
      direction: 'asc',
      favoritesFirst: false,
    });
  });

  it('names the sorted list', () => {
    expect(sortHeading(sort({ by: 'protein', direction: 'desc' }))).toBe('Highest Protein');
    expect(sortHeading(sort({ by: 'calories', direction: 'asc' }))).toBe('Lowest Calories');
    expect(sortHeading(sort({ by: 'name', direction: 'desc' }))).toBe('Z to A');
    expect(sortHeading(sort({ favoritesFirst: true }))).toBe('Favorites First');
    expect(sortHeading(DEFAULT_MENU_SORT)).toBe('');
  });
});

describe('sortMenu', () => {
  const titles = (items: { title: string; selected: boolean }[]) =>
    items.map((item) => `${item.selected ? '* ' : ''}${item.title}`);

  it('lists the main sorts and hides the order for menu order', () => {
    const menu = sortMenu(DEFAULT_MENU_SORT);
    expect(titles(menu.main)).toEqual(['* Menu Order', 'Protein', 'Calories', 'Carbs']);
    expect(titles(menu.more)).toEqual(['Fat', 'Fiber', 'Sugar', 'Sodium', 'Name']);
    expect(menu.directions).toEqual([]);
    expect(menu.favorites.selected).toBe(false);
  });

  it('checks the chosen nutrient and order', () => {
    const menu = sortMenu(sort({ by: 'total_sugars', direction: 'asc', favoritesFirst: true }));
    expect(titles(menu.more)).toContain('* Sugar');
    expect(titles(menu.directions)).toEqual(['High to Low', '* Low to High']);
    expect(menu.favorites.selected).toBe(true);
  });

  it('offers A to Z first for names', () => {
    expect(titles(sortMenu(sort({ by: 'name', direction: 'asc' })).directions)).toEqual([
      '* A to Z',
      'Z to A',
    ]);
  });

  it('summarizes the sort for the row', () => {
    expect(sortSummary(DEFAULT_MENU_SORT)).toBe('Menu Order');
    expect(sortSummary(sort({ favoritesFirst: true }))).toBe('Favorites First');
    expect(sortSummary(sort({ by: 'protein', direction: 'desc' }))).toBe('Highest Protein');
  });
});
