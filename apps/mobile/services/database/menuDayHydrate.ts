import type * as schema from './schema';
import type { FoodItem, Location, Menu } from './types';

export type DownloadedTreeRow = Record<string, unknown> & { id: number };
export type DownloadedMenuTree = DownloadedTreeRow & {
  menu_category:
    | (DownloadedTreeRow & {
        food_item:
          | (DownloadedTreeRow & {
              nutrition: DownloadedTreeRow | null;
              allergens: DownloadedTreeRow | null;
            })[]
          | null;
      })[]
    | null;
};

export interface DayMenusResult {
  names: string[];
  menus: Map<string, Location>;
}

export interface LocationHeaderFields {
  id: string;
  name: string | null;
  colloquial_name: string | null;
  description: string | null;
  address: string | null;
  regular_service_hours: schema.Location['regular_service_hours'];
  methods_of_payment: schema.Location['methods_of_payment'];
  meal_times: schema.Location['meal_times'];
  google_maps_link: string | null;
  apple_maps_link: string | null;
  image: string | null;
  force_close: boolean | null;
  created_at: string | null;
  updated_at: string | null;
  type_id: string | null;
  has_menus: boolean | null;
  display_order: number | null;
  latitude: number | null;
  longitude: number | null;
  type: string | null;
}

export const buildLocationShell = (
  locationName: string,
  header: LocationHeaderFields | undefined,
  menuName: string,
): Location => {
  const menuEntry: Menu = {
    menu_name: menuName,
    menu_categories: [],
  };
  return {
    location_name: locationName,
    menus: [menuEntry],
    type: header?.type || '',
    id: header?.id || '',
    name: header?.name || null,
    colloquial_name: header?.colloquial_name || null,
    description: header?.description || '',
    address: header?.address || '',
    type_id: header?.type_id || '',
    created_at: header?.created_at || null,
    updated_at: header?.updated_at || null,
    regular_service_hours: header?.regular_service_hours || undefined,
    methods_of_payment: header?.methods_of_payment || undefined,
    meal_times: header?.meal_times || undefined,
    google_maps_link: header?.google_maps_link || '',
    apple_maps_link: header?.apple_maps_link || '',
    image: header?.image || null,
    force_close: header?.force_close || false,
    has_menus: header?.has_menus || false,
    display_order: header?.display_order || 1000,
    latitude: header?.latitude || null,
    longitude: header?.longitude || null,
  };
};

const asBoolOrNull = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null;

const asStringOrNull = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

const projectAllergens = (raw: DownloadedTreeRow | null): schema.Allergens =>
  (raw
    ? {
        id: raw.id,
        beef: asBoolOrNull(raw.beef),
        egg: asBoolOrNull(raw.egg),
        fish: asBoolOrNull(raw.fish),
        peanuts: asBoolOrNull(raw.peanuts),
        pork: asBoolOrNull(raw.pork),
        shellfish: asBoolOrNull(raw.shellfish),
        soy: asBoolOrNull(raw.soy),
        tree_nuts: asBoolOrNull(raw.tree_nuts),
        wheat: asBoolOrNull(raw.wheat),
        sesame_seeds: asBoolOrNull(raw.sesame_seeds),
        vegan: asBoolOrNull(raw.vegan),
        vegetarian: asBoolOrNull(raw.vegetarian),
        halal: asBoolOrNull(raw.halal),
        milk: asBoolOrNull(raw.milk),
      }
    : null) as unknown as schema.Allergens;

const projectNutrition = (raw: DownloadedTreeRow | null): schema.Nutrition =>
  (raw
    ? {
        id: raw.id,
        calories: asStringOrNull(raw.calories),
        total_fat: asStringOrNull(raw.total_fat),
        total_carbohydrates: asStringOrNull(raw.total_carbohydrates),
        protein: asStringOrNull(raw.protein),
      }
    : null) as unknown as schema.Nutrition;

export const buildLocationDayMenusFromTree = (
  place: LocationHeaderFields,
  locationName: string,
  tree: readonly DownloadedMenuTree[],
): DayMenusResult => {
  const names: string[] = [];
  const menus = new Map<string, Location>();
  const categoriesByMeal = new Map<string, Map<string, { items: FoodItem[]; seen: Set<string> }>>();

  for (const menuRow of tree) {
    if (menuRow.location_id !== place.id) continue;
    const mealName = typeof menuRow.name === 'string' ? menuRow.name : null;
    if (!mealName) continue;

    let categoryMap = categoriesByMeal.get(mealName);
    if (!categoryMap) {
      categoryMap = new Map();
      categoriesByMeal.set(mealName, categoryMap);
      names.push(mealName);
    }

    for (const category of menuRow.menu_category ?? []) {
      const title = typeof category.title === 'string' ? category.title : null;
      if (!title) continue;

      let bucket = categoryMap.get(title);
      if (!bucket) {
        bucket = { items: [], seen: new Set() };
        categoryMap.set(title, bucket);
      }

      for (const food of category.food_item ?? []) {
        const foodName = typeof food.name === 'string' ? food.name : null;
        if (!foodName || bucket.seen.has(foodName)) continue;
        bucket.seen.add(foodName);
        bucket.items.push({
          name: foodName,
          link: typeof food.link === 'string' ? food.link : null,
          allergens: projectAllergens(food.allergens),
          nutrition: projectNutrition(food.nutrition),
        });
      }
    }
  }

  for (const [mealName, categoryMap] of categoriesByMeal.entries()) {
    const structured = buildLocationShell(locationName, place, mealName);
    const target = structured.menus[0].menu_categories;
    for (const [categoryTitle, bucket] of categoryMap.entries()) {
      target.push({
        category_title: categoryTitle,
        food_items: bucket.items,
      });
    }
    menus.set(mealName, structured);
  }

  return { names, menus };
};
