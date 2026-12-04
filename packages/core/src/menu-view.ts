export const NUTRITION_KEYS = [
  'calories',
  'protein',
  'total_carbohydrates',
  'total_fat',
  'saturated_fat',
  'trans_fat',
  'cholesterol',
  'sodium',
  'dietary_fiber',
  'total_sugars',
  'vitamin_d',
  'calcium',
  'iron',
  'potassium',
] as const;

export type NutritionKey = (typeof NUTRITION_KEYS)[number];

export type FoodNutrition = Partial<
  Record<NutritionKey | 'serving_size' | 'ingredients', string | null>
>;

export const ALLERGEN_KEYS = [
  'beef',
  'egg',
  'fish',
  'milk',
  'peanuts',
  'pork',
  'sesame_seeds',
  'shellfish',
  'soy',
  'tree_nuts',
  'wheat',
] as const;

export type AllergenKey = (typeof ALLERGEN_KEYS)[number];

export const DIET_KEYS = ['vegan', 'vegetarian', 'halal'] as const;

export type DietKey = (typeof DIET_KEYS)[number];

export const ALLERGEN_LABELS: Record<AllergenKey, string> = {
  milk: 'Milk',
  egg: 'Eggs',
  wheat: 'Wheat',
  soy: 'Soy',
  peanuts: 'Peanuts',
  tree_nuts: 'Tree Nuts',
  sesame_seeds: 'Sesame',
  fish: 'Fish',
  shellfish: 'Shellfish',
  beef: 'Beef',
  pork: 'Pork',
};

export const DIET_LABELS: Record<DietKey, string> = {
  vegan: 'Vegan',
  vegetarian: 'Vegetarian',
  halal: 'Halal',
};

export const foodFlagLabel = (key: AllergenKey | DietKey): string =>
  key in DIET_LABELS ? DIET_LABELS[key as DietKey] : ALLERGEN_LABELS[key as AllergenKey];

export type FoodFlags = Partial<Record<AllergenKey | DietKey, boolean>>;

export interface MenuFood {
  id: string;
  name: string;
  nutrition: FoodNutrition | null;
  flags: FoodFlags | null;
}

export interface MenuSection {
  title: string;
  foods: MenuFood[];
}

export interface PlaceMeal {
  meal: string;
  sections: MenuSection[];
}

export interface MenuDay {
  date: string;
  places: Record<string, PlaceMeal[]>;
}

const MEAL_ORDER = ['breakfast', 'brunch', 'lunch', 'dinner'];

const mealRank = (meal: string) => {
  const index = MEAL_ORDER.indexOf(meal.toLowerCase());
  return index === -1 ? MEAL_ORDER.length : index;
};

export const sortMeals = <T extends { meal: string }>(meals: T[]): T[] =>
  [...meals].sort((a, b) => mealRank(a.meal) - mealRank(b.meal) || a.meal.localeCompare(b.meal));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

const parseNutrition = (value: unknown): FoodNutrition | null => {
  if (!isRecord(value)) return null;
  const nutrition: FoodNutrition = {};
  for (const key of [...NUTRITION_KEYS, 'serving_size', 'ingredients'] as const) {
    nutrition[key] = asString(value[key]);
  }
  return nutrition;
};

const parseFlags = (value: unknown): FoodFlags | null => {
  if (!isRecord(value)) return null;
  const flags: FoodFlags = {};
  for (const key of [...ALLERGEN_KEYS, ...DIET_KEYS]) {
    if (typeof value[key] === 'boolean') flags[key] = value[key];
  }
  return flags;
};

export const parseMenuDay = (date: string, value: unknown): MenuDay => {
  const places: Record<string, PlaceMeal[]> = {};
  for (const menu of asArray(value)) {
    if (!isRecord(menu)) continue;
    const placeId = asString(menu.location_id);
    const meal = asString(menu.name);
    if (!placeId || !meal || menu.date !== date) continue;
    const sections = asArray(menu.menu_category).flatMap((category): MenuSection[] => {
      if (!isRecord(category)) return [];
      const title = asString(category.title);
      if (!title) return [];
      const foods = asArray(category.food_item).flatMap((food): MenuFood[] => {
        if (!isRecord(food)) return [];
        const name = asString(food.name);
        if (!name) return [];
        return [
          {
            id: String(food.id),
            name,
            nutrition: parseNutrition(food.nutrition),
            flags: parseFlags(food.allergens),
          },
        ];
      });
      return foods.length > 0 ? [{ title, foods }] : [];
    });
    if (sections.length === 0) continue;
    places[placeId] = sortMeals([...(places[placeId] ?? []), { meal, sections }]);
  }
  return { date, places };
};

export const nutrientAmount = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;
  const match = /\d+(\.\d+)?|\.\d+/.exec(value.replace(/,/g, ''));
  if (!match) return null;
  const amount = Number.parseFloat(match[0]);
  if (!Number.isFinite(amount)) return null;
  return value.trim().startsWith('<') ? amount / 2 : amount;
};

export type SortNutrient =
  | 'protein'
  | 'calories'
  | 'total_carbohydrates'
  | 'total_fat'
  | 'dietary_fiber'
  | 'total_sugars'
  | 'sodium';

export type SortKey = 'menu' | SortNutrient | 'name';

export type SortDirection = 'asc' | 'desc';

export const SORT_OPTIONS: { by: SortKey; label: string; direction: SortDirection }[] = [
  { by: 'menu', label: 'Menu Order', direction: 'desc' },
  { by: 'protein', label: 'Protein', direction: 'desc' },
  { by: 'calories', label: 'Calories', direction: 'asc' },
  { by: 'total_carbohydrates', label: 'Carbs', direction: 'asc' },
  { by: 'total_fat', label: 'Fat', direction: 'asc' },
  { by: 'dietary_fiber', label: 'Fiber', direction: 'desc' },
  { by: 'total_sugars', label: 'Sugar', direction: 'asc' },
  { by: 'sodium', label: 'Sodium', direction: 'asc' },
  { by: 'name', label: 'Name', direction: 'asc' },
];

export const sortLabel = (by: SortKey): string =>
  SORT_OPTIONS.find((option) => option.by === by)?.label ?? '';

export type MenuSortBy = 'menu' | 'protein' | 'calories' | 'total_carbohydrates' | 'total_fat';

export interface MenuSort {
  by: MenuSortBy;
  direction: SortDirection;
}

const WEBSITE_SORTS: readonly SortKey[] = [
  'menu',
  'protein',
  'calories',
  'total_carbohydrates',
  'total_fat',
];

export const MENU_SORT_OPTIONS = SORT_OPTIONS.filter((option) =>
  WEBSITE_SORTS.includes(option.by),
) as { by: MenuSortBy; label: string; direction: SortDirection }[];

export const DEFAULT_MENU_SORT: MenuSort = { by: 'menu', direction: 'desc' };

export interface MenuFilters {
  avoid: AllergenKey[];
  diets: DietKey[];
  favoritesOnly: boolean;
  mealPlanOnly: boolean;
}

export const NO_MENU_FILTERS: MenuFilters = {
  avoid: [],
  diets: [],
  favoritesOnly: false,
  mealPlanOnly: false,
};

export const activeFilterCount = (filters: MenuFilters, sort: MenuSort): number =>
  filters.avoid.length +
  filters.diets.length +
  Number(filters.favoritesOnly) +
  Number(filters.mealPlanOnly) +
  Number(sort.by !== 'menu');

const hasFlag = (food: MenuFood, key: AllergenKey | DietKey) => food.flags?.[key] === true;

const matchesDiet = (food: MenuFood, diet: DietKey) =>
  hasFlag(food, diet) || (diet === 'vegetarian' && hasFlag(food, 'vegan'));

export const normalizeSearch = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const matchesSearch = (name: string, query: string): boolean => {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeSearch(name);
  return words.every((word) => haystack.includes(word));
};

export interface MenuQuery {
  filters: MenuFilters;
  sort: MenuSort;
  search: string;
  favorites: ReadonlySet<string>;
  mealPlan: ReadonlySet<string>;
}

export const foodPasses = (food: MenuFood, query: MenuQuery): boolean => {
  const { filters } = query;
  if (filters.favoritesOnly && !query.favorites.has(food.name)) return false;
  if (filters.mealPlanOnly && !query.mealPlan.has(food.id)) return false;
  if (filters.avoid.some((key) => hasFlag(food, key))) return false;
  if (!filters.diets.every((diet) => matchesDiet(food, diet))) return false;
  return matchesSearch(food.name, query.search);
};

const sortHeading = (sort: MenuSort) => {
  const label = sortLabel(sort.by);
  return `${sort.direction === 'desc' ? 'Highest' : 'Lowest'} ${label}`;
};

export const applyMenuQuery = (sections: MenuSection[], query: MenuQuery): MenuSection[] => {
  const kept = sections
    .map((section) => ({
      title: section.title,
      foods: section.foods.filter((food) => foodPasses(food, query)),
    }))
    .filter((section) => section.foods.length > 0);
  const { sort } = query;
  if (sort.by === 'menu') return kept;
  const by = sort.by;
  const sign = sort.direction === 'desc' ? -1 : 1;
  const foods = kept
    .flatMap((section) => section.foods)
    .map((food, index) => ({ food, index, amount: nutrientAmount(food.nutrition?.[by]) }))
    .sort((a, b) => {
      if (a.amount === null && b.amount === null) return a.index - b.index;
      if (a.amount === null) return 1;
      if (b.amount === null) return -1;
      return (a.amount - b.amount) * sign || a.index - b.index;
    })
    .map((entry) => entry.food);
  return foods.length > 0 ? [{ title: sortHeading(sort), foods }] : [];
};

export const countFoods = (sections: MenuSection[]) =>
  sections.reduce((total, section) => total + section.foods.length, 0);

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; value: T };

export type MenuPaneView =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'no-menu'; placesWithMenus: string[] }
  | { kind: 'no-matches'; meal: string; meals: string[]; hidden: number }
  | { kind: 'ready'; meal: string; meals: string[]; sections: MenuSection[] };

export interface MenuPaneInput {
  day: LoadState<MenuDay>;
  placeId: string;
  meal: string | null;
  query: MenuQuery;
}

export const menuPaneView = ({ day, placeId, meal, query }: MenuPaneInput): MenuPaneView => {
  switch (day.status) {
    case 'loading':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error' };
    case 'ready': {
      const meals = day.value.places[placeId] ?? [];
      if (meals.length === 0) {
        return { kind: 'no-menu', placesWithMenus: Object.keys(day.value.places) };
      }
      const chosen = meals.find((entry) => entry.meal === meal) ?? meals[0];
      const names = meals.map((entry) => entry.meal);
      const sections = applyMenuQuery(chosen.sections, query);
      if (sections.length === 0) {
        return {
          kind: 'no-matches',
          meal: chosen.meal,
          meals: names,
          hidden: countFoods(chosen.sections),
        };
      }
      return { kind: 'ready', meal: chosen.meal, meals: names, sections };
    }
  }
};

export interface SearchHit {
  placeId: string;
  meal: string;
  section: string;
  food: MenuFood;
}

export const searchMenuDay = (day: MenuDay, search: string, limit = 50): SearchHit[] => {
  if (normalizeSearch(search) === '') return [];
  const hits: SearchHit[] = [];
  for (const [placeId, meals] of Object.entries(day.places)) {
    for (const { meal, sections } of meals) {
      for (const section of sections) {
        for (const food of section.foods) {
          if (matchesSearch(food.name, search)) {
            hits.push({ placeId, meal, section: section.title, food });
          }
        }
      }
    }
  }
  return hits.slice(0, limit);
};

export const pickDefaultMeal = (
  meals: string[],
  mealTimes: { name: string; start_time: number; end_time: number }[] | null,
  time: number | null,
): string | null => {
  if (meals.length === 0) return null;
  if (time !== null && mealTimes) {
    const current = mealTimes.find((entry) => time >= entry.start_time && time < entry.end_time);
    if (current && meals.includes(current.name)) return current.name;
    const next = [...mealTimes]
      .filter((entry) => entry.start_time > time && meals.includes(entry.name))
      .sort((a, b) => a.start_time - b.start_time)[0];
    if (next) return next.name;
    if (mealTimes.length > 0) return meals[meals.length - 1];
  }
  return meals[0];
};
