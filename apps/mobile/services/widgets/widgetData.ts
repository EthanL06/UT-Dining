import { type MealTime, type ServiceHours, toCentralTime } from '@ut-dining/core';
import { asc, eq, inArray } from 'drizzle-orm';
import { type DrizzleDB, todaysFavoriteMenuRows } from '~/services/database/database';
import * as schema from '~/services/database/schema';
import type {
  WidgetFavoriteInput,
  WidgetInput,
  WidgetMenuInput,
  WidgetPlaceInput,
} from '~/utils/widgetTimeline';

const DINING_HALL_TYPE = 'Dining Hall';
const DAY_MS = 24 * 60 * 60_000;

const toMealTimes = (value: unknown): MealTime[] =>
  (Array.isArray(value) ? value : []).flatMap((entry: unknown) => {
    const meal = typeof entry === 'string' ? (JSON.parse(entry) as unknown) : entry;
    return meal && typeof meal === 'object' && 'name' in meal ? [meal as MealTime] : [];
  });

const readPlaces = (db: DrizzleDB, dates: string[], useColloquialNames: boolean) => {
  const menuDates = new Map<string, string[]>();
  for (const row of db
    .selectDistinct({ id: schema.menu.location_id, date: schema.menu.date })
    .from(schema.menu)
    .where(inArray(schema.menu.date, dates))
    .all()) {
    if (row.id === null) continue;
    menuDates.set(row.id, [...(menuDates.get(row.id) ?? []), row.date]);
  }

  return db
    .select({ location: schema.location, type: schema.location_type.name })
    .from(schema.location)
    .innerJoin(schema.location_type, eq(schema.location.type_id, schema.location_type.id))
    .orderBy(asc(schema.location_type.display_order), asc(schema.location.display_order))
    .all()
    .flatMap(({ location, type }): WidgetPlaceInput[] =>
      location.name
        ? [
            {
              name: location.name,
              label: (useColloquialNames && location.colloquial_name) || location.name,
              hours: (location.regular_service_hours ?? {}) as Partial<ServiceHours>,
              mealTimes: toMealTimes(location.meal_times),
              forceClose: location.force_close,
              hasMenus: location.has_menus,
              isDiningHall: type === DINING_HALL_TYPE,
              menuDates: menuDates.get(location.id) ?? [],
            },
          ]
        : [],
    );
};

const readMenus = (db: DrizzleDB, dates: string[], halls: string[]): WidgetMenuInput[] => {
  if (halls.length === 0) return [];
  const menus = new Map<string, WidgetMenuInput>();
  const rows = db
    .select({
      date: schema.menu.date,
      location: schema.location.name,
      meal: schema.menu.name,
      dish: schema.food_item.name,
    })
    .from(schema.food_item)
    .innerJoin(schema.menu_category, eq(schema.food_item.menu_category_id, schema.menu_category.id))
    .innerJoin(schema.menu, eq(schema.menu_category.menu_id, schema.menu.id))
    .innerJoin(schema.location, eq(schema.menu.location_id, schema.location.id))
    .where(inArray(schema.menu.date, dates))
    .orderBy(asc(schema.menu_category.id), asc(schema.food_item.id))
    .all();

  for (const row of rows) {
    if (!row.location || !row.meal || !row.dish || !halls.includes(row.location)) continue;
    const key = `${row.date}|${row.location}|${row.meal}`;
    const menu = menus.get(key) ?? {
      date: row.date,
      location: row.location,
      meal: row.meal,
      dishes: [],
    };
    if (!menu.dishes.includes(row.dish)) menu.dishes.push(row.dish);
    menus.set(key, menu);
  }
  return [...menus.values()];
};

const readFavorites = (db: DrizzleDB, today: string): WidgetFavoriteInput[] => {
  const saved = db
    .select({ name: schema.favorites.name, location: schema.favorites.location_name })
    .from(schema.favorites)
    .all();
  const wanted = new Set(saved.map((row) => `${row.name}|${row.location}`));
  return todaysFavoriteMenuRows(
    db,
    saved.map((row) => row.name),
    today,
  ).flatMap((row) =>
    row.name && row.location && row.menu && wanted.has(`${row.name}|${row.location}`)
      ? [{ date: today, dish: row.name, location: row.location, meal: row.menu }]
      : [],
  );
};

export const readWidgetInput = (
  db: DrizzleDB,
  now: Date,
  options: { scheme: string; useColloquialNames: boolean },
): WidgetInput => {
  const today = toCentralTime(now).date;
  const tomorrow = toCentralTime(new Date(now.getTime() + DAY_MS)).date;
  const dates = [today, tomorrow];
  const places = readPlaces(db, dates, options.useColloquialNames);
  const halls = places.filter((place) => place.hasMenus).map((place) => place.name);
  return {
    places,
    menus: readMenus(db, dates, halls),
    favorites: readFavorites(db, today),
    scheme: options.scheme,
  };
};
