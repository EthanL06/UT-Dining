import { type AllergyProfile, isHiddenByProfile, isHidingAllergies } from '@ut-dining/core';
import type { RowPosition } from '~/components/FoodComponent';
import type * as schema from '~/services/database/schema';
import type { FoodItem, MenuCategory } from '~/services/database/types';
import type { FiltersState } from '~/store/useFiltersStore';
import { foodFilter, hasActiveFilters } from './filter';
import { DEFAULT_MENU_SORT, isSorting, type MenuSort, sortFoods, sortHeading } from './menuSort';

export type HeaderRow = { type: 'category_header'; id: string; title: string; isExpanded: boolean };
export type FoodRow = {
  type: 'food_item';
  id: string;
  categoryId: string;
  data: FoodItem;
  position: RowPosition;
};
export type MenuRow = HeaderRow | FoodRow;

export type MenuSource = {
  id: string;
  title: string;
  foods: { id: string; data: FoodItem }[];
}[];

export type RowCache = Map<string, MenuRow>;

export const toMenuSource = (categories: readonly MenuCategory[]): MenuSource =>
  categories.map((category) => {
    const id = `${category.category_title}`;
    return {
      id,
      title: category.category_title ?? '',
      foods: category.food_items.map((data, index) => ({
        id: `${id}-${data.name}-${index}`,
        data,
      })),
    };
  });

const positionAt = (index: number, count: number): RowPosition => {
  if (count === 1) return 'single';
  if (index === 0) return 'first';
  return index === count - 1 ? 'last' : 'middle';
};

const cached = <T extends MenuRow>(cache: RowCache, key: string, make: () => T): T => {
  const existing = cache.get(key);
  if (existing) return existing as T;
  const row = make();
  cache.set(key, row);
  return row;
};

type SourceFood = MenuSource[number]['foods'][number];

const pushSection = (
  rows: MenuRow[],
  cache: RowCache,
  section: { id: string; title: string; foods: { food: SourceFood; categoryId: string }[] },
  collapsed: ReadonlySet<string>,
) => {
  const isExpanded = !collapsed.has(section.id);
  rows.push(
    cached(cache, `h|${section.id}|${isExpanded}`, () => ({
      type: 'category_header',
      id: section.id,
      title: section.title,
      isExpanded,
    })),
  );
  if (!isExpanded) return;
  const count = section.foods.length;
  section.foods.forEach(({ food, categoryId }, index) => {
    const position = positionAt(index, count);
    rows.push(
      cached(cache, `f|${food.id}|${position}`, () => ({
        type: 'food_item',
        id: food.id,
        categoryId,
        data: food.data,
        position,
      })),
    );
  });
};

export const sortedSectionId = (sort: MenuSort) => `sorted|${sortHeading(sort)}`;

export const buildMenuRows = (
  source: MenuSource,
  {
    collapsed,
    matches,
    sort = DEFAULT_MENU_SORT,
    favoriteNames,
  }: {
    collapsed: ReadonlySet<string>;
    matches?: (food: FoodItem, categoryId: string) => boolean;
    sort?: MenuSort;
    favoriteNames?: ReadonlySet<string>;
  },
  cache: RowCache,
): MenuRow[] => {
  const rows: MenuRow[] = [];
  const sections = source.map((category) => ({
    id: category.id,
    title: category.title,
    foods: (matches
      ? category.foods.filter((food) => matches(food.data, category.id))
      : category.foods
    ).map((food) => ({ food, categoryId: category.id })),
  }));
  if (isSorting(sort)) {
    const foods = sortFoods(
      sections.flatMap((section) => section.foods),
      sort,
      (entry) => entry.food.data,
      favoriteNames,
    );
    if (foods.length > 0) {
      pushSection(
        rows,
        cache,
        { id: sortedSectionId(sort), title: sortHeading(sort), foods },
        collapsed,
      );
    }
    return rows;
  }
  for (const section of sections) {
    if (matches && section.foods.length === 0) continue;
    pushSection(rows, cache, section, collapsed);
  }
  return rows;
};

export const foodMatcher = ({
  query,
  filters,
  favorites,
  isInMealPlan,
  allergyProfile,
}: {
  query: string;
  filters: FiltersState['filters'];
  favorites: schema.Favorite[];
  isInMealPlan: (food: FoodItem, categoryId: string) => boolean;
  allergyProfile?: AllergyProfile;
}): ((food: FoodItem, categoryId: string) => boolean) | undefined => {
  const needle = query.trim().toLowerCase();
  const filtering = hasActiveFilters(filters);
  const hiding = allergyProfile !== undefined && isHidingAllergies(allergyProfile);
  if (!needle && !filtering && !hiding) return undefined;
  const passesFilters = filtering ? foodFilter(filters, favorites, isInMealPlan) : null;
  return (food, categoryId) => {
    if (needle && !(food.name ?? '').toLowerCase().includes(needle)) return false;
    if (allergyProfile && isHiddenByProfile(food.allergens, allergyProfile)) return false;
    return passesFilters === null || passesFilters(food, categoryId);
  };
};
