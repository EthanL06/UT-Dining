import { findBySlug, parseSharePath, type ShareTarget } from '@ut-dining/core';

export type ShareLinkData = {
  locations: { name: string; hasMenus: boolean }[];
  menuNames?: string[];
  categories?: { title: string; foods: string[] }[];
};

export type ShareBase =
  | { pathname: '/location/[location]'; params: { location: string; date?: string; menu?: string } }
  | { pathname: '/location_generic/[location]'; params: { location: string } };

export type ShareDish = {
  food: string;
  menu: string;
  category: string;
  location: string;
  date: string;
};

export type ShareResolution =
  | { status: 'loading' }
  | { status: 'ready'; base: ShareBase; dish: ShareDish | null }
  | { status: 'missing'; message: string; base: ShareBase | null };

export type ShareStep = 'location' | 'menus' | 'dishes' | 'done';

export const nextShareStep = (target: ShareTarget, data: ShareLinkData): ShareStep => {
  const location = findBySlug(data.locations, target.location, (row) => row.name);
  if (!location || target.kind === 'place' || !location.hasMenus) return 'done';
  if (!data.menuNames) return 'menus';
  const meal = findBySlug(data.menuNames, target.meal, (name) => name);
  if (!meal || target.kind === 'menu') return 'done';
  return data.categories ? 'done' : 'dishes';
};

export const resolveShareLink = (target: ShareTarget, data: ShareLinkData): ShareResolution => {
  if (data.locations.length === 0) return { status: 'loading' };
  const location = findBySlug(data.locations, target.location, (row) => row.name);
  if (!location) {
    return { status: 'missing', message: "We couldn't find that place.", base: null };
  }
  if (!location.hasMenus) {
    return {
      status: 'ready',
      base: { pathname: '/location_generic/[location]', params: { location: location.name } },
      dish: null,
    };
  }
  const placeBase: ShareBase = {
    pathname: '/location/[location]',
    params: { location: location.name },
  };
  if (target.kind === 'place') return { status: 'ready', base: placeBase, dish: null };

  if (!data.menuNames) return { status: 'loading' };
  const meal = findBySlug(data.menuNames, target.meal, (name) => name);
  if (!meal) {
    return { status: 'missing', message: "UT hasn't posted that menu here.", base: placeBase };
  }
  const menuBase: ShareBase = {
    pathname: '/location/[location]',
    params: { location: location.name, date: target.date, menu: meal },
  };
  if (target.kind === 'menu') return { status: 'ready', base: menuBase, dish: null };

  if (!data.categories) return { status: 'loading' };
  for (const category of data.categories) {
    const food = findBySlug(category.foods, target.dish, (name) => name);
    if (food) {
      return {
        status: 'ready',
        base: menuBase,
        dish: {
          food,
          menu: meal,
          category: category.title,
          location: location.name,
          date: target.date,
        },
      };
    }
  }
  return {
    status: 'missing',
    message: "That dish isn't on this menu anymore.",
    base: menuBase,
  };
};

const SHARE_HOST = /^https?:\/\/(www\.)?utdining\.app(?=[/?#]|$)/i;

const safeParse = (path: string) => {
  try {
    return parseSharePath(path);
  } catch {
    return null;
  }
};

export const shareRedirectPath = (url: string): string | null => {
  const path = (url.replace(SHARE_HOST, '').split(/[?#]/)[0] ?? '') || '/';
  if (!path.startsWith('/') || !safeParse(path)) return null;
  return `/shared?path=${encodeURIComponent(path)}`;
};

export const shareTargetFromParam = (path: string | undefined): ShareTarget | null =>
  path ? safeParse(path) : null;
