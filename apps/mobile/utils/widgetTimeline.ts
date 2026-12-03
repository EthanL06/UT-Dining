import {
  formatHhmm,
  getNextOpening,
  getOpenRanges,
  type MealTime,
  type ServiceHours,
  toCentralTime,
  toMinutes,
} from '@ut-dining/core';

export type WidgetTone = 'open' | 'soon' | 'closed';

export interface WidgetPlaceInput {
  name: string;
  label: string;
  hours: Partial<ServiceHours> | null;
  mealTimes: MealTime[];
  forceClose: boolean;
  hasMenus: boolean;
  isDiningHall: boolean;
  menuDates: string[];
}

export interface WidgetMenuInput {
  date: string;
  location: string;
  meal: string;
  dishes: string[];
}

export interface WidgetFavoriteInput {
  date: string;
  dish: string;
  location: string;
  meal: string;
}

export interface WidgetInput {
  places: WidgetPlaceInput[];
  menus: WidgetMenuInput[];
  favorites: WidgetFavoriteInput[];
  scheme: string;
}

export interface WidgetPlace {
  name: string;
  label: string;
  tone: WidgetTone;
  time: string;
  left: number;
  link: string;
}

export interface WidgetMeal {
  hall: string;
  label: string;
  meal: string;
  time: string;
  left: number;
  serving: boolean;
  dishes: string[];
  link: string;
}

export interface WidgetFavorite {
  dish: string;
  hall: string;
  time: string;
  now: boolean;
  link: string;
}

export interface WidgetSnapshot {
  places: WidgetPlace[];
  halls: WidgetPlace[];
  openCount: number;
  meals: WidgetMeal[];
  favorites: WidgetFavorite[];
  homeLink: string;
  favoritesLink: string;
}

export interface WidgetEntry {
  date: Date;
  props: WidgetSnapshot;
}

export const WIDGET_PLACE_LIMIT = 8;
export const WIDGET_DISH_LIMIT = 6;
export const WIDGET_FAVORITE_LIMIT = 6;
export const WIDGET_CLOSING_SOON_MINUTES = 30;
export const WIDGET_STEP_MS = 5 * 60_000;
export const WIDGET_REFRESH_MS = 30 * 60_000;
export const WIDGET_HORIZON_MS = 12 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 100) / 100));

const sameMeal = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const hallKey = (name: string) => name.replace(/[^A-Za-z0-9_]/g, '_');

export const placeLink = (scheme: string, place: Pick<WidgetPlaceInput, 'name' | 'hasMenus'>) =>
  `${scheme}://${place.hasMenus ? 'location' : 'location_generic'}/${encodeURIComponent(place.name)}`;

interface PlaceStatus {
  tone: WidgetTone;
  time: string;
  left: number;
  rank: number;
  opensAt: number;
}

export const placeStatus = (place: WidgetPlaceInput, now: Date): PlaceStatus => {
  const { date, day, time } = toCentralTime(now);
  const minutes = toMinutes(time);
  const servesToday = !place.hasMenus || place.menuDates.includes(date);
  const current =
    place.forceClose || !servesToday
      ? undefined
      : getOpenRanges(place.hours, day)?.find(
          (range) => minutes >= toMinutes(range.open) && minutes < toMinutes(range.close),
        );

  if (current) {
    const remaining = toMinutes(current.close) - minutes;
    const span = Math.max(1, toMinutes(current.close) - toMinutes(current.open));
    return {
      tone: remaining <= WIDGET_CLOSING_SOON_MINUTES ? 'soon' : 'open',
      time: `Until ${formatHhmm(current.close)}`,
      left: clamp(remaining / span),
      rank: 0,
      opensAt: 0,
    };
  }

  const closed = { tone: 'closed' as const, left: 0 };
  if (place.forceClose) return { ...closed, time: 'Closed', rank: 2, opensAt: 0 };

  const next = getNextOpening(place.hours, day, time);
  if (next && next.daysFromNow === 0 && servesToday) {
    return {
      ...closed,
      time: `Opens at ${formatHhmm(next.open)}`,
      rank: 1,
      opensAt: toMinutes(next.open),
    };
  }
  if (next && next.daysFromNow === 1) {
    return { ...closed, time: 'Opens tomorrow', rank: 2, opensAt: 0 };
  }
  return { ...closed, time: 'Closed today', rank: 2, opensAt: 0 };
};

const dishesFor = (input: WidgetInput, date: string, location: string, meal: string) =>
  input.menus.find(
    (menu) => menu.date === date && menu.location === location && sameMeal(menu.meal, meal),
  )?.dishes;

const sortedMeals = (place: WidgetPlaceInput) =>
  [...place.mealTimes].sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));

export const mealStatus = (input: WidgetInput, place: WidgetPlaceInput, now: Date): WidgetMeal => {
  const { date, time } = toCentralTime(now);
  const minutes = toMinutes(time);
  const base = {
    hall: place.name,
    label: place.label,
    link: placeLink(input.scheme, place),
  };
  const meals = sortedMeals(place);
  const today = place.forceClose
    ? []
    : meals.flatMap((meal) => {
        const dishes = dishesFor(input, date, place.name, meal.name);
        return dishes ? [{ meal, dishes }] : [];
      });

  const current = today.find(
    ({ meal }) => minutes >= toMinutes(meal.start_time) && minutes < toMinutes(meal.end_time),
  );
  if (current) {
    const end = toMinutes(current.meal.end_time);
    const span = Math.max(1, end - toMinutes(current.meal.start_time));
    return {
      ...base,
      meal: current.meal.name,
      time: `Until ${formatHhmm(current.meal.end_time)}`,
      left: clamp((end - minutes) / span),
      serving: true,
      dishes: current.dishes.slice(0, WIDGET_DISH_LIMIT),
    };
  }

  const later = today.find(({ meal }) => toMinutes(meal.start_time) > minutes);
  if (later) {
    return {
      ...base,
      meal: later.meal.name,
      time: `At ${formatHhmm(later.meal.start_time)}`,
      left: 1,
      serving: false,
      dishes: later.dishes.slice(0, WIDGET_DISH_LIMIT),
    };
  }

  const tomorrow = toCentralTime(new Date(now.getTime() + DAY_MS)).date;
  const first = meals.flatMap((meal) => {
    const dishes = dishesFor(input, tomorrow, place.name, meal.name);
    return dishes ? [{ meal, dishes }] : [];
  })[0];
  if (first) {
    return {
      ...base,
      meal: first.meal.name,
      time: `Tomorrow at ${formatHhmm(first.meal.start_time)}`,
      left: 1,
      serving: false,
      dishes: first.dishes.slice(0, WIDGET_DISH_LIMIT),
    };
  }

  return { ...base, meal: 'No menu', time: '', left: 0, serving: false, dishes: [] };
};

export const favoritesAt = (input: WidgetInput, now: Date): WidgetFavorite[] => {
  const { date, time } = toCentralTime(now);
  const minutes = toMinutes(time);
  const seen = new Set<string>();

  return input.favorites
    .filter((favorite) => favorite.date === date)
    .flatMap((favorite) => {
      const place = input.places.find((candidate) => candidate.name === favorite.location);
      if (!place) return [];
      const meal = place.mealTimes.find((candidate) => sameMeal(candidate.name, favorite.meal));
      if (meal && toMinutes(meal.end_time) <= minutes) return [];
      const start = meal ? toMinutes(meal.start_time) : 0;
      const now = meal ? minutes >= start : false;
      return [
        {
          dish: favorite.dish,
          hall: place.label,
          time: now ? 'Now' : meal ? formatHhmm(meal.start_time) : '',
          now,
          link: placeLink(input.scheme, place),
          start,
        },
      ];
    })
    .sort((a, b) => Number(b.now) - Number(a.now) || a.start - b.start)
    .filter((favorite) => {
      const key = `${favorite.dish}|${favorite.hall}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, WIDGET_FAVORITE_LIMIT)
    .map(({ start: _start, ...favorite }) => favorite);
};

export const widgetSnapshot = (input: WidgetInput, now: Date): WidgetSnapshot => {
  const statuses = input.places.map((place, index) => ({
    place,
    index,
    status: placeStatus(place, now),
  }));
  const toPlace = ({ place, status }: (typeof statuses)[number]): WidgetPlace => ({
    name: place.name,
    label: place.label,
    tone: status.tone,
    time: status.time,
    left: status.left,
    link: placeLink(input.scheme, place),
  });
  const ordered = [...statuses].sort(
    (a, b) =>
      a.status.rank - b.status.rank || a.status.opensAt - b.status.opensAt || a.index - b.index,
  );
  const halls = statuses.filter(({ place }) => place.isDiningHall && place.hasMenus);

  return {
    places: ordered.slice(0, WIDGET_PLACE_LIMIT).map(toPlace),
    halls: halls.map(toPlace),
    openCount: statuses.filter(({ status }) => status.tone !== 'closed').length,
    meals: halls.map(({ place }) => mealStatus(input, place, now)),
    favorites: favoritesAt(input, now),
    homeLink: `${input.scheme}://`,
    favoritesLink: `${input.scheme}://favorites`,
  };
};

const withoutProgress = (snapshot: WidgetSnapshot) =>
  JSON.stringify({
    ...snapshot,
    places: snapshot.places.map(({ left: _left, ...rest }) => rest),
    halls: snapshot.halls.map(({ left: _left, ...rest }) => rest),
    meals: snapshot.meals.map(({ left: _left, ...rest }) => rest),
  });

export const buildWidgetTimeline = (input: WidgetInput, now: Date): WidgetEntry[] => {
  const start = now.getTime();
  const first = widgetSnapshot(input, now);
  const entries: WidgetEntry[] = [{ date: now, props: first }];
  let lastKey = withoutProgress(first);
  let lastAt = start;

  for (
    let at = Math.ceil((start + 1) / WIDGET_STEP_MS) * WIDGET_STEP_MS;
    at <= start + WIDGET_HORIZON_MS;
    at += WIDGET_STEP_MS
  ) {
    const props = widgetSnapshot(input, new Date(at));
    const key = withoutProgress(props);
    if (key !== lastKey || at - lastAt >= WIDGET_REFRESH_MS) {
      entries.push({ date: new Date(at), props });
      lastKey = key;
      lastAt = at;
    }
  }
  return entries;
};

export const openNowProps = (snapshot: WidgetSnapshot) => ({
  places: snapshot.places,
  openCount: snapshot.openCount,
  homeLink: snapshot.homeLink,
});

export const currentMealProps = (snapshot: WidgetSnapshot) => ({ meals: snapshot.meals });

export const favoritesProps = (snapshot: WidgetSnapshot) => ({
  favorites: snapshot.favorites,
  favoritesLink: snapshot.favoritesLink,
});

export const statusGridProps = (snapshot: WidgetSnapshot) => ({
  places: snapshot.places,
  halls: snapshot.halls,
  openCount: snapshot.openCount,
  homeLink: snapshot.homeLink,
});

export type OpenNowProps = ReturnType<typeof openNowProps>;
export type CurrentMealProps = ReturnType<typeof currentMealProps>;
export type FavoritesProps = ReturnType<typeof favoritesProps>;
export type StatusGridProps = ReturnType<typeof statusGridProps>;
