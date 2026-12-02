import { daysBetweenDateKeys, formatCentralDateKey } from './central-time.ts';

export const SHARE_ORIGIN = 'https://utdining.app';

export type ShareTarget =
  | { kind: 'dish'; location: string; date: string; meal: string; dish: string }
  | { kind: 'menu'; location: string; date: string; meal: string }
  | { kind: 'place'; location: string };

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugify = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const sharePath = (target: ShareTarget): string => {
  switch (target.kind) {
    case 'dish':
      return `/dish/${target.location}/${target.date}/${target.meal}/${target.dish}/`;
    case 'menu':
      return `/menu/${target.location}/${target.date}/${target.meal}/`;
    case 'place':
      return `/place/${target.location}/`;
  }
};

export const shareUrl = (target: ShareTarget, origin: string = SHARE_ORIGIN): string =>
  `${origin.replace(/\/$/, '')}${sharePath(target)}`;

export const dishShareTarget = (dish: {
  location: string;
  date: string;
  meal: string;
  name: string;
}): ShareTarget => ({
  kind: 'dish',
  location: slugify(dish.location),
  date: dish.date,
  meal: slugify(dish.meal),
  dish: slugify(dish.name),
});

export const menuShareTarget = (menu: {
  location: string;
  date: string;
  meal: string;
}): ShareTarget => ({
  kind: 'menu',
  location: slugify(menu.location),
  date: menu.date,
  meal: slugify(menu.meal),
});

export const placeShareTarget = (location: string): ShareTarget => ({
  kind: 'place',
  location: slugify(location),
});

export const parseSharePath = (path: string): ShareTarget | null => {
  const clean = path.split(/[?#]/)[0] ?? '';
  const parts = clean.split('/').filter(Boolean).map(decodeURIComponent);
  const [kind, location, date, meal, dish] = parts;
  if (!location || !SLUG.test(location)) return null;
  if (kind === 'place' && parts.length === 2) return { kind, location };
  if (!date || !DATE_KEY.test(date) || !meal || !SLUG.test(meal)) return null;
  if (kind === 'menu' && parts.length === 4) return { kind, location, date, meal };
  if (kind === 'dish' && parts.length === 5 && dish && SLUG.test(dish)) {
    return { kind, location, date, meal, dish };
  }
  return null;
};

export const findBySlug = <T>(
  items: readonly T[],
  slug: string,
  name: (item: T) => string | null | undefined,
): T | undefined => items.find((item) => slugify(name(item) ?? '') === slug);

export const shareDayLabel = (date: string, today: string): string => {
  const days = daysBetweenDateKeys(today, date);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return `on ${formatCentralDateKey(date, { weekday: 'short', month: 'short', day: 'numeric' })}`;
};

export const dishShareMessage = (
  dish: { name: string; location: string; meal: string; date: string },
  today: string,
): string =>
  `${dish.name} is at ${dish.location} for ${dish.meal.toLowerCase()} ${shareDayLabel(dish.date, today)}`;

export const menuShareMessage = (
  menu: { location: string; meal: string; date: string },
  today: string,
): string =>
  `Here's what ${menu.location} has for ${menu.meal.toLowerCase()} ${shareDayLabel(menu.date, today)}`;

export const placeShareMessage = (location: string): string =>
  `${location} hours and menus on UT Dining`;
