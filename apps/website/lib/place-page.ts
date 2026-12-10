import {
  type DaySchedule,
  formatCentralDateKey,
  formatHhmm,
  getOpenRanges,
  type Hhmm,
  type MealTime,
  slugify,
  WEEKDAYS_FROM_MONDAY,
  type Weekday,
  type ZonedNow,
} from '@ut-dining/core';
import { formatHours, type MenuCategory } from '@/lib/share-data';

type Hours = Partial<Record<Weekday, Partial<DaySchedule>>> | null;

export type PlaceRow = {
  id: string;
  name: string | null;
  colloquial_name: string | null;
  description: string | null;
  address: string | null;
  has_menus: boolean | null;
  force_close: boolean | null;
  regular_service_hours: Hours;
  meal_times: MealTime[] | null;
  location_type: { name: string | null } | null;
  latitude: number | null;
  longitude: number | null;
};

export type TodayMenuRow = {
  location_id: string;
  name: string | null;
  menu_category: { title: string | null; food_item: { name: string | null }[] | null }[] | null;
};

export type DayHours = { day: Weekday; label: string; hours: string; today: boolean };

export type MealMenu = { name: string; categories: MenuCategory[] };

export type PlacePage = {
  name: string;
  slug: string;
  alias: string | null;
  description: string | null;
  address: string;
  kind: 'dining-hall' | 'other';
  hasMenus: boolean;
  date: string;
  todayHours: string;
  week: DayHours[];
  mealTimes: { name: string; hours: string }[];
  meals: MealMenu[];
  hours: Hours;
  forceClosed: boolean;
  geo: { latitude: number; longitude: number } | null;
};

const capitalize = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const clock = (time: Hhmm) => formatHhmm(time).padStart(8, '0');

const toMeals = (menus: TodayMenuRow[]): MealMenu[] =>
  menus
    .map((menu) => ({
      name: menu.name ?? '',
      categories: (menu.menu_category ?? [])
        .map((category) => ({
          title: category.title ?? '',
          dishes: (category.food_item ?? []).map((food) => food.name ?? '').filter(Boolean),
        }))
        .filter((category) => category.dishes.length > 0),
    }))
    .filter((meal) => meal.name && meal.categories.length > 0);

export const buildPlacePage = (
  row: PlaceRow,
  menus: TodayMenuRow[],
  now: ZonedNow,
): PlacePage | null => {
  const name = row.name?.trim();
  if (!name) return null;
  const alias = row.colloquial_name?.trim();
  const forceClosed = row.force_close === true;
  const rangesFor = (day: Weekday) =>
    forceClosed && day === now.day ? null : getOpenRanges(row.regular_service_hours, day);
  const hoursFor = (day: Weekday) => {
    const ranges = rangesFor(day);
    return ranges ? formatHours(ranges) : 'Closed';
  };
  return {
    name,
    slug: slugify(name),
    alias: alias && alias !== name ? alias : null,
    description: row.description?.trim() || null,
    address: row.address?.trim() ?? '',
    kind: row.location_type?.name === 'Dining Hall' ? 'dining-hall' : 'other',
    hasMenus: row.has_menus === true,
    date: now.date,
    todayHours: formatHours(rangesFor(now.day)),
    week: WEEKDAYS_FROM_MONDAY.map((day) => ({
      day,
      label: capitalize(day),
      hours: hoursFor(day),
      today: day === now.day,
    })),
    mealTimes: (row.meal_times ?? []).map((meal) => ({
      name: meal.name,
      hours: `${clock(meal.start_time)} to ${clock(meal.end_time)}`,
    })),
    meals: toMeals(menus.filter((menu) => menu.location_id === row.id)),
    hours: row.regular_service_hours,
    forceClosed,
    geo:
      typeof row.latitude === 'number' && typeof row.longitude === 'number'
        ? { latitude: row.latitude, longitude: row.longitude }
        : null,
  };
};

export const buildPlacePages = (
  rows: PlaceRow[],
  menus: TodayMenuRow[],
  now: ZonedNow,
): PlacePage[] => {
  const pages = rows.flatMap((row) => buildPlacePage(row, menus, now) ?? []);
  const seen = new Set<string>();
  return pages.filter((page) => {
    if (!page.slug || seen.has(page.slug)) return false;
    seen.add(page.slug);
    return true;
  });
};

const distance = (a: PlacePage['geo'], b: PlacePage['geo']) => {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const x = (b.longitude - a.longitude) * Math.cos(((a.latitude + b.latitude) * Math.PI) / 360);
  const y = b.latitude - a.latitude;
  return x * x + y * y;
};

export const nearbyPlaces = (page: PlacePage, pages: PlacePage[], count = 4): PlacePage[] =>
  pages
    .filter((other) => other.slug !== page.slug && other.geo)
    .map((other) => ({ other, gap: distance(page.geo, other.geo) }))
    .filter(({ gap }) => Number.isFinite(gap))
    .sort((a, b) => a.gap - b.gap)
    .slice(0, count)
    .map(({ other }) => other);

export const hourRanges = (hours: string): string[] => hours.split(', ');

export const placePath = (page: Pick<PlacePage, 'slug'>) => `/place/${page.slug}/`;

export const placeDay = (page: Pick<PlacePage, 'date'>) =>
  formatCentralDateKey(page.date, { weekday: 'long', month: 'long', day: 'numeric' });

export const placeTitle = (page: PlacePage): string =>
  page.hasMenus ? `${page.name} Menu Today & Hours` : `${page.name} Hours`;

const named = (page: PlacePage) => (page.alias ? `${page.name} (${page.alias})` : page.name);

export const placeDescription = (page: PlacePage): string => {
  const dishes = page.meals
    .flatMap((meal) => meal.categories.flatMap((category) => category.dishes.slice(0, 1)))
    .slice(0, 4);
  if (dishes.length > 0) {
    return `Today's menu at ${named(page)}: ${dishes.join(', ')} and more. Hours for every day, meal times and nutrition.`;
  }
  if (page.hasMenus) {
    return `Today's menu, hours for every day and meal times at ${named(page)} on the UT Austin campus.`;
  }
  return `Hours for every day at ${named(page)} on the UT Austin campus. Today: ${page.todayHours}.`;
};

const SCHEMA_DAY: Record<Weekday, string> = {
  monday: 'https://schema.org/Monday',
  tuesday: 'https://schema.org/Tuesday',
  wednesday: 'https://schema.org/Wednesday',
  thursday: 'https://schema.org/Thursday',
  friday: 'https://schema.org/Friday',
  saturday: 'https://schema.org/Saturday',
  sunday: 'https://schema.org/Sunday',
};

const schemaTime = (time: number) => {
  const capped = Math.min(time, 2359);
  return `${String(Math.floor(capped / 100)).padStart(2, '0')}:${String(capped % 100).padStart(2, '0')}`;
};

const postalAddress = (address: string) => {
  const match = address.match(/^(.*?),?\s+(Austin),?\s+(TX)\s*(\d{5})?$/);
  if (!match) return { '@type': 'PostalAddress', streetAddress: address };
  const [, street, locality, region, postalCode] = match;
  return {
    '@type': 'PostalAddress',
    streetAddress: street,
    addressLocality: locality,
    addressRegion: region,
    ...(postalCode ? { postalCode } : {}),
    addressCountry: 'US',
  };
};

const placeEntity = (page: PlacePage, url: string, menuUrl: string) => ({
  '@type': page.kind === 'dining-hall' ? 'Restaurant' : 'FoodEstablishment',
  '@id': `${url}#place`,
  name: page.name,
  ...(page.alias ? { alternateName: page.alias } : {}),
  ...(page.description ? { description: page.description } : {}),
  url,
  ...(page.address ? { address: postalAddress(page.address) } : {}),
  ...(page.hasMenus ? { hasMenu: menuUrl } : {}),
  ...(page.geo ? { geo: { '@type': 'GeoCoordinates', ...page.geo } } : {}),
  openingHoursSpecification: WEEKDAYS_FROM_MONDAY.flatMap((day) =>
    (getOpenRanges(page.hours, day) ?? []).map((range) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: SCHEMA_DAY[day],
      opens: schemaTime(range.open),
      closes: schemaTime(range.close),
    })),
  ),
});

export type Crumb = { name: string; url: string };

export const placeStructuredData = (
  page: PlacePage,
  url: string,
  menuUrl: string,
  crumbs: Crumb[],
) => ({
  '@context': 'https://schema.org',
  '@graph': [
    placeEntity(page, url, menuUrl),
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: crumb.url,
      })),
    },
  ],
});

export const menusStructuredData = (
  places: PlacePage[],
  url: string,
  name: string,
  description: string,
  placeUrl: (page: PlacePage) => string,
) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  '@id': `${url}#page`,
  name,
  description,
  url,
  inLanguage: 'en-US',
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: places.length,
    itemListElement: places.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: placeTitle(page),
      url: placeUrl(page),
    })),
  },
});

export type MealPreview = { meal: string; dishes: string[]; more: number };

export const mealPreviews = (page: Pick<PlacePage, 'meals'>, count = 4): MealPreview[] =>
  page.meals.map((meal) => {
    const all = [...new Set(meal.categories.flatMap((category) => category.dishes))];
    const firsts = [...new Set(meal.categories.map((category) => category.dishes[0]))];
    const dishes = [...new Set([...firsts, ...all])].slice(0, count);
    return { meal: meal.name, dishes, more: all.length - dishes.length };
  });
