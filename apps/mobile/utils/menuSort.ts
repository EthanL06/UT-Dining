import type { FoodItem } from '~/services/database/types';

export type MenuSort = 'default' | 'protein' | 'proteinPerCalorie' | 'calories';

export const MENU_SORTS: { id: MenuSort; label: string; heading: string }[] = [
  { id: 'default', label: 'Menu Order', heading: '' },
  { id: 'protein', label: 'Most Protein', heading: 'Most Protein' },
  { id: 'proteinPerCalorie', label: 'Protein per Calorie', heading: 'Most Protein per Calorie' },
  { id: 'calories', label: 'Fewest Calories', heading: 'Fewest Calories' },
];

export const isMenuSort = (value: unknown): value is MenuSort =>
  MENU_SORTS.some((sort) => sort.id === value);

export const sortHeading = (sort: MenuSort) =>
  MENU_SORTS.find((option) => option.id === sort)?.heading ?? '';

export const nutrientAmount = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  const match = /\d+(\.\d+)?|\.\d+/.exec(value.replace(/,/g, ''));
  if (!match) return null;
  const amount = Number.parseFloat(match[0]);
  if (!Number.isFinite(amount)) return null;
  return value.trim().startsWith('<') ? amount / 2 : amount;
};

const sortKey = (food: FoodItem, sort: Exclude<MenuSort, 'default'>): number | null => {
  const protein = nutrientAmount(food.nutrition?.protein);
  const calories = nutrientAmount(food.nutrition?.calories);
  switch (sort) {
    case 'protein':
      return protein === null ? null : -protein;
    case 'calories':
      return calories;
    case 'proteinPerCalorie':
      if (protein === null || calories === null || calories <= 0) return null;
      return -(protein / calories);
  }
};

export const sortFoods = <T>(
  entries: readonly T[],
  sort: MenuSort,
  food: (entry: T) => FoodItem,
): T[] => {
  if (sort === 'default') return [...entries];
  const keyed = entries.map((entry, index) => ({ entry, index, key: sortKey(food(entry), sort) }));
  keyed.sort((a, b) => {
    if (a.key === null && b.key === null) return a.index - b.index;
    if (a.key === null) return 1;
    if (b.key === null) return -1;
    return a.key - b.key || a.index - b.index;
  });
  return keyed.map(({ entry }) => entry);
};
