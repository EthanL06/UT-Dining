import type { FoodItem } from '~/services/database/types';

export type SortNutrient =
  | 'protein'
  | 'calories'
  | 'total_carbohydrates'
  | 'total_fat'
  | 'dietary_fiber'
  | 'total_sugars'
  | 'sodium';

export type SortBy = 'menu' | SortNutrient | 'name';

export type SortDirection = 'desc' | 'asc';

export type MenuSort = {
  by: SortBy;
  direction: SortDirection;
  favoritesFirst: boolean;
};

export const DEFAULT_MENU_SORT: MenuSort = {
  by: 'menu',
  direction: 'desc',
  favoritesFirst: false,
};

export const SORT_BY_OPTIONS: { id: SortBy; label: string; direction: SortDirection }[] = [
  { id: 'menu', label: 'Menu Order', direction: 'desc' },
  { id: 'protein', label: 'Protein', direction: 'desc' },
  { id: 'calories', label: 'Calories', direction: 'asc' },
  { id: 'total_carbohydrates', label: 'Carbs', direction: 'asc' },
  { id: 'total_fat', label: 'Fat', direction: 'asc' },
  { id: 'dietary_fiber', label: 'Fiber', direction: 'desc' },
  { id: 'total_sugars', label: 'Sugar', direction: 'asc' },
  { id: 'sodium', label: 'Sodium', direction: 'asc' },
  { id: 'name', label: 'Name', direction: 'asc' },
];

const optionFor = (by: SortBy) => SORT_BY_OPTIONS.find((option) => option.id === by);

export const isSortBy = (value: unknown): value is SortBy =>
  SORT_BY_OPTIONS.some((option) => option.id === value);

export const defaultDirection = (by: SortBy): SortDirection => optionFor(by)?.direction ?? 'desc';

export const parseMenuSort = (value: unknown): MenuSort => {
  if (typeof value !== 'object' || value === null) return DEFAULT_MENU_SORT;
  const saved = value as Partial<Record<keyof MenuSort, unknown>>;
  const by = isSortBy(saved.by) ? saved.by : 'menu';
  return {
    by,
    direction:
      saved.direction === 'asc' || saved.direction === 'desc'
        ? saved.direction
        : defaultDirection(by),
    favoritesFirst: saved.favoritesFirst === true,
  };
};

export const isSorting = (sort: MenuSort) => sort.by !== 'menu' || sort.favoritesFirst;

export const directionLabels = (by: SortBy): Record<SortDirection, string> =>
  by === 'name' ? { asc: 'A to Z', desc: 'Z to A' } : { desc: 'High to Low', asc: 'Low to High' };

export const sortHeading = (sort: MenuSort): string => {
  if (sort.by === 'menu') return sort.favoritesFirst ? 'Favorites First' : '';
  if (sort.by === 'name') return directionLabels('name')[sort.direction];
  const label = optionFor(sort.by)?.label ?? '';
  const amount = sort.direction === 'desc' ? 'Highest' : 'Lowest';
  return `${amount} ${label}`;
};

export const nutrientAmount = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  const match = /\d+(\.\d+)?|\.\d+/.exec(value.replace(/,/g, ''));
  if (!match) return null;
  const amount = Number.parseFloat(match[0]);
  if (!Number.isFinite(amount)) return null;
  return value.trim().startsWith('<') ? amount / 2 : amount;
};

const nutrientValue = (food: FoodItem, nutrient: SortNutrient) =>
  nutrientAmount(food.nutrition?.[nutrient]);

type Keyed<T> = { entry: T; index: number; item: FoodItem; favorite: number };

const compareNames = <T>(a: Keyed<T>, b: Keyed<T>) =>
  (a.item.name ?? '').localeCompare(b.item.name ?? '', 'en', { sensitivity: 'base' });

export const sortFoods = <T>(
  entries: readonly T[],
  sort: MenuSort,
  food: (entry: T) => FoodItem,
  favoriteNames: ReadonlySet<string> = new Set(),
): T[] => {
  if (!isSorting(sort)) return [...entries];
  const sign = sort.direction === 'desc' ? -1 : 1;
  const keyed = entries.map((entry, index) => {
    const item = food(entry);
    return { entry, index, item, favorite: favoriteNames.has(item.name ?? '') ? 0 : 1 };
  });
  const values = new Map<number, number | null>();
  const value = (row: Keyed<T>) => {
    if (sort.by === 'menu' || sort.by === 'name') return null;
    if (!values.has(row.index)) values.set(row.index, nutrientValue(row.item, sort.by));
    return values.get(row.index) ?? null;
  };
  const byKey = (a: Keyed<T>, b: Keyed<T>) => {
    if (sort.by === 'menu') return 0;
    if (sort.by === 'name') return sign * compareNames(a, b);
    const left = value(a);
    const right = value(b);
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return sign * (left - right);
  };
  keyed.sort(
    (a, b) =>
      (sort.favoritesFirst ? a.favorite - b.favorite : 0) || byKey(a, b) || a.index - b.index,
  );
  return keyed.map(({ entry }) => entry);
};

export const MAIN_SORTS: SortBy[] = ['menu', 'protein', 'calories', 'total_carbohydrates'];

export type SortMenuItem =
  | { kind: 'by'; by: SortBy; title: string; selected: boolean }
  | { kind: 'direction'; direction: SortDirection; title: string; selected: boolean }
  | { kind: 'favorites'; title: string; selected: boolean };

export type SortMenu = {
  main: SortMenuItem[];
  more: SortMenuItem[];
  directions: SortMenuItem[];
  favorites: SortMenuItem;
};

export const sortMenu = (sort: MenuSort): SortMenu => {
  const byItem = (by: SortBy): SortMenuItem => ({
    kind: 'by',
    by,
    title: optionFor(by)?.label ?? '',
    selected: sort.by === by,
  });
  const labels = directionLabels(sort.by);
  const order: SortDirection[] = sort.by === 'name' ? ['asc', 'desc'] : ['desc', 'asc'];
  return {
    main: MAIN_SORTS.map(byItem),
    more: SORT_BY_OPTIONS.filter((option) => !MAIN_SORTS.includes(option.id)).map((option) =>
      byItem(option.id),
    ),
    directions:
      sort.by === 'menu'
        ? []
        : order.map((direction) => ({
            kind: 'direction',
            direction,
            title: labels[direction],
            selected: sort.direction === direction,
          })),
    favorites: { kind: 'favorites', title: 'Favorites on Top', selected: sort.favoritesFirst },
  };
};

export const sortSummary = (sort: MenuSort) => {
  if (sort.by === 'menu') return sort.favoritesFirst ? 'Favorites First' : 'Menu Order';
  return sortHeading(sort);
};
