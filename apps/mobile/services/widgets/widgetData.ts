import { type MealTime, type ServiceHours, toCentralTime } from '@ut-dining/core';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { type DrizzleDB, todaysFavoriteMenuRows } from '~/services/database/database';
import * as schema from '~/services/database/schema';
import { WIDGET_DISH_LIMIT } from '~/utils/widgetClock';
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

const WIDGET_DISH_FETCH_LIMIT = WIDGET_DISH_LIMIT * 3;

const collectDistinctDishes = (
  db: DrizzleDB,
  menuId: number,
  dishes: string[],
  seen: Set<string>,
) => {
  const sample = db
    .select({ dish: schema.food_item.name })
    .from(schema.menu_category)
    .innerJoin(schema.food_item, eq(schema.food_item.menu_category_id, schema.menu_category.id))
    .where(eq(schema.menu_category.menu_id, menuId))
    .orderBy(asc(schema.menu_category.id), asc(schema.food_item.id))
    .limit(WIDGET_DISH_FETCH_LIMIT)
    .all();

  for (const row of sample) {
    if (!row.dish || seen.has(row.dish)) continue;
    seen.add(row.dish);
    dishes.push(row.dish);
    if (dishes.length >= WIDGET_DISH_LIMIT) return;
  }

  if (sample.length < WIDGET_DISH_FETCH_LIMIT) return;

  const rest = db
    .select({ dish: schema.food_item.name })
    .from(schema.menu_category)
    .innerJoin(schema.food_item, eq(schema.food_item.menu_category_id, schema.menu_category.id))
    .where(eq(schema.menu_category.menu_id, menuId))
    .orderBy(asc(schema.menu_category.id), asc(schema.food_item.id))
    .all();

  for (const row of rest) {
    if (!row.dish || seen.has(row.dish)) continue;
    seen.add(row.dish);
    dishes.push(row.dish);
    if (dishes.length >= WIDGET_DISH_LIMIT) return;
  }
};

const readMenus = (db: DrizzleDB, dates: string[], halls: string[]): WidgetMenuInput[] => {
  if (halls.length === 0) return [];
  const hallSet = new Set(halls);
  const menuRows = db
    .select({
      id: schema.menu.id,
      date: schema.menu.date,
      location: schema.location.name,
      meal: schema.menu.name,
    })
    .from(schema.menu)
    .innerJoin(schema.location, eq(schema.menu.location_id, schema.location.id))
    .where(and(inArray(schema.menu.date, dates), eq(schema.location.has_menus, true)))
    .orderBy(asc(schema.menu.id))
    .all();

  const menus = new Map<string, { entry: WidgetMenuInput; seen: Set<string> }>();
  for (const row of menuRows) {
    if (!row.location || !row.meal || !hallSet.has(row.location)) continue;
    const key = `${row.date}|${row.location}|${row.meal}`;
    let bucket = menus.get(key);
    if (!bucket) {
      bucket = {
        entry: { date: row.date, location: row.location, meal: row.meal, dishes: [] },
        seen: new Set(),
      };
      menus.set(key, bucket);
    }
    if (bucket.entry.dishes.length >= WIDGET_DISH_LIMIT) continue;
    collectDistinctDishes(db, row.id, bucket.entry.dishes, bucket.seen);
  }
  return [...menus.values()]
    .filter(({ entry }) => entry.dishes.length > 0)
    .map(({ entry }) => entry);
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
