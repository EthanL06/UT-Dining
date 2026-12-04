import {
  dishShareTarget,
  menuShareTarget,
  placeShareTarget,
  SHARE_LOOK_IDS,
  type ShareTarget,
  shareImageSlug,
  sharePath,
  toCentralTime,
} from '@ut-dining/core';
import { rest } from '@/lib/share-data';

type LocationRow = { id: string; name: string | null };
type MenuRow = {
  id: number;
  name: string | null;
  date: string;
  location_id: string;
  menu_category: { food_item: { name: string | null }[] | null }[] | null;
};

const PAGE = 1000;
const DAY_MS = 86_400_000;

export const FALLBACK_SLUG = ['place', 'ut-dining'];

export const shareTargets = (
  locations: LocationRow[],
  menus: MenuRow[],
  dishDates: string[],
): ShareTarget[] => {
  const names = new Map(locations.map((row) => [row.id, row.name ?? '']));
  const places = locations.filter((row) => row.name).map((row) => placeShareTarget(row.name ?? ''));
  const menuTargets = menus.flatMap((menu) => {
    const location = names.get(menu.location_id);
    if (!location || !menu.name) return [];
    const meal = { location, date: menu.date, meal: menu.name };
    const dishes = dishDates.includes(menu.date)
      ? (menu.menu_category ?? [])
          .flatMap((category) => category.food_item ?? [])
          .flatMap((food) => (food.name ? [dishShareTarget({ ...meal, name: food.name })] : []))
      : [];
    return [menuShareTarget(meal), ...dishes];
  });
  const unique = new Map([...places, ...menuTargets].map((target) => [sharePath(target), target]));
  return [...unique.values()];
};

const allRows = async <T>(query: string): Promise<T[]> => {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await rest<T[]>(`${query}&limit=${PAGE}&offset=${offset}`);
    if (!page) return rows;
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
};

export const prebuiltShareSlugs = async (): Promise<string[][]> => {
  if (process.env.WEBSITE_SHARE_IMAGES !== '1') {
    return SHARE_LOOK_IDS.map((look) => shareImageSlug(FALLBACK_SLUG, look));
  }
  const today = toCentralTime().date;
  const tomorrow = toCentralTime(new Date(Date.now() + DAY_MS)).date;
  const [locations, menus] = await Promise.all([
    allRows<LocationRow>('location?select=id,name&order=id'),
    allRows<MenuRow>(
      `menu?select=id,name,date,location_id,menu_category(food_item(name))&date=gte.${today}&order=id`,
    ),
  ]);
  const slugs = shareTargets(locations, menus, [today, tomorrow]).map((target) =>
    sharePath(target).split('/').filter(Boolean),
  );
  return SHARE_LOOK_IDS.flatMap((look) =>
    [FALLBACK_SLUG, ...slugs].map((slug) => shareImageSlug(slug, look)),
  );
};
