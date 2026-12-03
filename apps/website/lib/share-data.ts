import {
  findBySlug,
  formatCentralDateKey,
  formatHhmm,
  getOpenRanges,
  isWithinRanges,
  type ShareTarget,
  type TimeRange,
  toCentralTime,
} from '@ut-dining/core';
import { log } from '@/lib/log';

export const SHARE_REVALIDATE_SECONDS = 300;

type LocationRow = {
  id: string;
  name: string | null;
  address: string;
  image: string | null;
  force_close: boolean;
  has_menus: boolean | null;
  regular_service_hours: Parameters<typeof getOpenRanges>[0];
};

type FoodRow = {
  name: string | null;
  nutrition: {
    calories: string | null;
    protein: string | null;
    total_carbohydrates: string | null;
    total_fat: string | null;
    serving_size: string | null;
  } | null;
  allergens: Record<string, boolean | number | null> | null;
};

type CategoryRow = { title: string | null; food_item: FoodRow[] | null };

type MenuRow = { id: number; name: string | null };

export type Place = {
  name: string;
  slug: string;
  address: string;
  image: string | null;
  hasMenus: boolean;
  todayHours: string;
  openNow: boolean;
};

export type Dish = {
  name: string;
  category: string;
  calories: string | null;
  protein: string | null;
  carbs: string | null;
  fat: string | null;
  servingSize: string | null;
  tags: string[];
};

export type ShareView =
  | { kind: 'dish'; place: Place; date: string; meal: string; dish: Dish }
  | { kind: 'menu'; place: Place; date: string; meal: string; categories: MenuCategory[] }
  | { kind: 'place'; place: Place; note: string | null }
  | { kind: 'missing' };

export type MenuCategory = { title: string; dishes: string[] };

const TAGS: [string, string][] = [
  ['halal', 'Halal'],
  ['vegan', 'Vegan'],
  ['vegetarian', 'Vegetarian'],
];

const source = () => {
  const url = process.env.WEBSITE_SUPABASE_URL;
  const key = process.env.WEBSITE_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
};

type CachedRequestInit = RequestInit & { next?: { revalidate: number } };

export const rest = async <T>(query: string): Promise<T | null> => {
  const config = source();
  if (!config) return null;
  try {
    const init: CachedRequestInit = {
      headers: { apikey: config.key, Authorization: `Bearer ${config.key}` },
      next: { revalidate: SHARE_REVALIDATE_SECONDS },
    };
    const response = await fetch(`${config.url}/rest/v1/${query}`, init);
    if (!response.ok) {
      log.warn(`Share lookup failed with ${response.status}`);
      return null;
    }
    return (await response.json()) as T;
  } catch (error) {
    log.warn('Share lookup failed', error);
    return null;
  }
};

export const formatHours = (ranges: TimeRange[] | null): string =>
  ranges
    ? ranges
        .map(
          (range) =>
            `${formatHhmm(range.open).padStart(8, '0')} to ${formatHhmm(range.close).padStart(8, '0')}`,
        )
        .join(', ')
    : 'Closed today';

export const formatDay = (date: string): string =>
  formatCentralDateKey(date, { weekday: 'short', month: 'short', day: 'numeric' });

const toPlace = (row: LocationRow, slug: string): Place => {
  const now = toCentralTime();
  const ranges = row.force_close ? null : getOpenRanges(row.regular_service_hours, now.day);
  return {
    name: row.name ?? '',
    slug,
    address: row.address,
    image: row.image,
    hasMenus: row.has_menus === true,
    todayHours: formatHours(ranges),
    openNow: isWithinRanges(ranges, now.time),
  };
};

const findLocation = async (slug: string) => {
  const rows = await rest<LocationRow[]>(
    'location?select=id,name,address,image,force_close,has_menus,regular_service_hours',
  );
  const row = rows ? findBySlug(rows, slug, (location) => location.name) : undefined;
  return row ? { row, place: toPlace(row, slug) } : null;
};

const findMenu = async (locationId: string, date: string, meal: string) => {
  const menus = await rest<MenuRow[]>(
    `menu?select=id,name&location_id=eq.${encodeURIComponent(locationId)}&date=eq.${date}`,
  );
  const menu = menus ? findBySlug(menus, meal, (row) => row.name) : undefined;
  if (!menu) return null;
  const categories = await rest<CategoryRow[]>(
    `menu_category?select=title,food_item(name,nutrition!food_item_nutrition_id_fkey(calories,protein,total_carbohydrates,total_fat,serving_size),allergens!food_item_allergens_id_fkey(halal,vegan,vegetarian))&menu_id=eq.${menu.id}&order=id`,
  );
  return categories ? { name: menu.name ?? '', categories } : null;
};

const toDish = (food: FoodRow, category: string): Dish => ({
  name: food.name ?? '',
  category,
  calories: food.nutrition?.calories ?? null,
  protein: food.nutrition?.protein ?? null,
  carbs: food.nutrition?.total_carbohydrates ?? null,
  fat: food.nutrition?.total_fat ?? null,
  servingSize: food.nutrition?.serving_size ?? null,
  tags: TAGS.filter(([key]) => food.allergens?.[key] === true).map(([, label]) => label),
});

const missingNote = (target: ShareTarget, meal: string | null) => {
  if (target.kind === 'dish')
    return "That dish isn't on the menu anymore. Here's the place instead.";
  if (target.kind === 'menu') {
    return meal
      ? `UT hasn't posted ${meal.toLowerCase()} here for that day.`
      : "UT hasn't posted that menu here.";
  }
  return null;
};

export const getShareView = async (target: ShareTarget): Promise<ShareView> => {
  const location = await findLocation(target.location);
  if (!location) return { kind: 'missing' };
  const { row, place } = location;
  if (target.kind === 'place') return { kind: 'place', place, note: null };

  const menu = await findMenu(row.id, target.date, target.meal);
  if (!menu) return { kind: 'place', place, note: missingNote(target, null) };

  if (target.kind === 'menu') {
    return {
      kind: 'menu',
      place,
      date: target.date,
      meal: menu.name,
      categories: menu.categories
        .map((category) => ({
          title: category.title ?? '',
          dishes: (category.food_item ?? []).map((food) => food.name ?? '').filter(Boolean),
        }))
        .filter((category) => category.dishes.length > 0),
    };
  }

  for (const category of menu.categories) {
    const food = findBySlug(category.food_item ?? [], target.dish, (item) => item.name);
    if (food) {
      return {
        kind: 'dish',
        place,
        date: target.date,
        meal: menu.name,
        dish: toDish(food, category.title ?? ''),
      };
    }
  }
  return { kind: 'place', place, note: missingNote(target, menu.name) };
};
