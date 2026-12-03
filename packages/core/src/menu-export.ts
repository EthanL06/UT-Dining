import {
  ALLERGEN_KEYS,
  DIET_KEYS,
  type FoodFlags,
  type FoodNutrition,
  type MenuDay,
  NUTRITION_KEYS,
} from './menu-view.ts';

export const EXPORT_COLUMNS = [
  'date',
  'location',
  'meal',
  'category',
  'food',
  'serving_size',
  ...NUTRITION_KEYS,
  ...ALLERGEN_KEYS,
  ...DIET_KEYS,
  'ingredients',
] as const;

export type ExportColumn = (typeof EXPORT_COLUMNS)[number];

export type ExportRow = Record<ExportColumn, string | boolean | null>;

const flagValue = (flags: FoodFlags | null, key: keyof FoodFlags) =>
  flags && typeof flags[key] === 'boolean' ? (flags[key] ?? null) : null;

export const exportRow = (base: {
  date: string;
  location: string;
  meal: string;
  category: string;
  food: string;
  nutrition: FoodNutrition | null;
  flags: FoodFlags | null;
}): ExportRow => {
  const row = {
    date: base.date,
    location: base.location,
    meal: base.meal,
    category: base.category,
    food: base.food,
    serving_size: base.nutrition?.serving_size ?? null,
    ingredients: base.nutrition?.ingredients ?? null,
  } as ExportRow;
  for (const key of NUTRITION_KEYS) row[key] = base.nutrition?.[key] ?? null;
  for (const key of [...ALLERGEN_KEYS, ...DIET_KEYS]) row[key] = flagValue(base.flags, key);
  return row;
};

export interface MenuDayExportScope {
  placeIds?: readonly string[];
  meal?: string;
}

export const rowsFromMenuDay = (
  day: MenuDay,
  placeNames: Readonly<Record<string, string>>,
  scope: MenuDayExportScope = {},
): ExportRow[] => {
  const ids = scope.placeIds ?? Object.keys(day.places);
  return ids
    .map((id) => ({ id, name: placeNames[id] ?? id }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(({ id, name }) =>
      (day.places[id] ?? [])
        .filter((entry) => scope.meal === undefined || entry.meal === scope.meal)
        .flatMap(({ meal, sections }) =>
          sections.flatMap((section) =>
            section.foods.map((food) =>
              exportRow({
                date: day.date,
                location: name,
                meal,
                category: section.title,
                food: food.name,
                nutrition: food.nutrition,
                flags: food.flags,
              }),
            ),
          ),
        ),
    );
};

export interface ArchiveDish {
  id: string;
  nutrition: FoodNutrition | null;
  allergens: FoodFlags | null;
}

export interface ArchiveDay {
  date: string;
  menus: {
    location: string;
    location_id: string;
    meal: string;
    categories: { name: string; items: { dish_id: string; name: string }[] }[];
  }[];
}

export const rowsFromArchiveDay = (
  day: ArchiveDay,
  dishes: ReadonlyMap<string, ArchiveDish>,
  placeIds: ReadonlySet<string> | null = null,
): ExportRow[] =>
  day.menus
    .filter((menu) => placeIds === null || placeIds.has(menu.location_id))
    .flatMap((menu) =>
      menu.categories.flatMap((category) =>
        category.items.map((item) => {
          const dish = dishes.get(item.dish_id);
          return exportRow({
            date: day.date,
            location: menu.location,
            meal: menu.meal,
            category: category.name,
            food: item.name,
            nutrition: dish?.nutrition ?? null,
            flags: dish?.allergens ?? null,
          });
        }),
      ),
    );

export interface WaybackDay {
  date: string;
  menus: {
    location: string;
    location_id: string | null;
    meal: string;
    categories: { name: string; items: { name: string; flags: string[] }[] }[];
  }[];
}

const FLAG_KEYS: readonly string[] = [...ALLERGEN_KEYS, ...DIET_KEYS];

const waybackFlags = (flags: readonly string[]): FoodFlags | null => {
  const known = flags.filter((flag) => FLAG_KEYS.includes(flag));
  return known.length > 0 ? Object.fromEntries(known.map((flag) => [flag, true])) : null;
};

export const rowsFromWaybackDay = (
  day: WaybackDay,
  placeIds: ReadonlySet<string> | null = null,
): ExportRow[] =>
  day.menus
    .filter(
      (menu) => placeIds === null || (menu.location_id !== null && placeIds.has(menu.location_id)),
    )
    .flatMap((menu) =>
      menu.categories.flatMap((category) =>
        category.items.map((item) =>
          exportRow({
            date: day.date,
            location: menu.location,
            meal: menu.meal,
            category: category.name,
            food: item.name,
            nutrition: null,
            flags: waybackFlags(item.flags),
          }),
        ),
      ),
    );

const csvCell = (value: string | boolean | null): string => {
  if (value === null) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows: readonly ExportRow[]): string => {
  const lines = [
    EXPORT_COLUMNS.join(','),
    ...rows.map((row) => EXPORT_COLUMNS.map((column) => csvCell(row[column])).join(',')),
  ];
  return `${lines.join('\r\n')}\r\n`;
};

export const toJson = (rows: readonly ExportRow[]): string => `${JSON.stringify(rows, null, 2)}\n`;

export const ARCHIVE_FIRST_DATE = '2025-07-27';

const datesUnder = (paths: readonly string[], pattern: RegExp): string[] =>
  paths
    .map((path) => pattern.exec(path)?.[1])
    .filter((date): date is string => date !== undefined)
    .sort();

export const archiveDatesFromTree = (paths: readonly string[]): string[] =>
  datesUnder(paths, /^menus\/\d{4}\/(\d{4}-\d{2}-\d{2})\.json$/);

export const waybackDatesFromTree = (paths: readonly string[]): string[] =>
  datesUnder(paths, /^archive\/wayback\/\d{4}\/(\d{4}-\d{2}-\d{2})\.json$/);

export interface DatesManifest {
  menus: string[];
  wayback: string[];
}

export const datesManifestFromTree = (paths: readonly string[]): DatesManifest => ({
  menus: archiveDatesFromTree(paths),
  wayback: waybackDatesFromTree(paths),
});

const dateKeys = (value: unknown): string[] | null =>
  Array.isArray(value) &&
  value.every((date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date))
    ? [...value].sort()
    : null;

export const parseDatesManifest = (value: unknown): DatesManifest | null => {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  const menus = dateKeys(record.menus);
  const wayback = dateKeys(record.wayback ?? []);
  if (menus === null || wayback === null || menus.length === 0) return null;
  return { menus, wayback };
};

export const datesInRange = (from: string, to: string): string[] => {
  const dates: string[] = [];
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return dates;
  for (let at = start; at <= end; at += 86_400_000) {
    dates.push(new Date(at).toISOString().slice(0, 10));
  }
  return dates;
};

export const addDaysToKey = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
