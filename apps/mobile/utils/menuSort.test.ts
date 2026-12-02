import { describe, expect, it } from 'vitest';

import type { FoodItem } from '~/services/database/types';

import { isMenuSort, nutrientAmount, sortFoods, sortHeading } from './menuSort';

const food = (name: string, calories: string | null, protein: string | null): FoodItem =>
  ({ name, link: '', nutrition: { calories, protein } }) as unknown as FoodItem;

const items = [
  food('Salad', '120', '3g'),
  food('Chicken', '240', '31g'),
  food('Mystery', null, null),
  food('Water', '0', '0g'),
  food('Steak', '400', '34g'),
  food('Eggs', '140', '12g'),
];

const names = (result: FoodItem[]) => result.map((item) => item.name);
const sorted = (sort: Parameters<typeof sortFoods>[1]) =>
  names(sortFoods(items, sort, (item) => item));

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
    expect(sorted('default')).toEqual(names(items));
  });

  it('puts the most protein first and missing nutrition last', () => {
    expect(sorted('protein')).toEqual(['Steak', 'Chicken', 'Eggs', 'Salad', 'Water', 'Mystery']);
  });

  it('puts the fewest calories first', () => {
    expect(sorted('calories')).toEqual(['Water', 'Salad', 'Eggs', 'Chicken', 'Steak', 'Mystery']);
  });

  it('ranks protein per calorie and skips foods with no calories', () => {
    expect(sorted('proteinPerCalorie')).toEqual([
      'Chicken',
      'Eggs',
      'Steak',
      'Salad',
      'Mystery',
      'Water',
    ]);
  });

  it('keeps ties in menu order', () => {
    const tied = [food('A', '100', '10g'), food('B', '100', '10g'), food('C', '100', '10g')];
    expect(names(sortFoods(tied, 'protein', (item) => item))).toEqual(['A', 'B', 'C']);
  });
});

describe('menu sort labels', () => {
  it('recognizes stored sorts', () => {
    expect(isMenuSort('protein')).toBe(true);
    expect(isMenuSort('carbs')).toBe(false);
    expect(isMenuSort(undefined)).toBe(false);
  });

  it('names the sorted list', () => {
    expect(sortHeading('protein')).toBe('Most Protein');
    expect(sortHeading('default')).toBe('');
  });
});
