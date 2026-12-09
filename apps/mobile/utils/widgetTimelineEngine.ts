import { formatHhmm, getOpenRanges, WEEKDAYS } from '@ut-dining/core';
import {
  type CentralTick,
  placeLink,
  WIDGET_CLOSING_SOON_MINUTES,
  WIDGET_FAVORITE_LIMIT,
  WIDGET_PLACE_LIMIT,
} from './widgetClock';
import type { WidgetFavorite, WidgetMeal, WidgetPlace, WidgetSnapshot } from './widgetTimeline';
import type {
  PreparedDay,
  PreparedFavorite,
  PreparedMeal,
  PreparedPlace,
  PreparedRange,
  PreparedTimeline,
} from './widgetTimelinePrepare';

const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 100) / 100));

const getLink = (scheme: string, place: PreparedPlace): string => {
  if (place.link === null) place.link = placeLink(scheme, place.raw);
  return place.link;
};

const getCloseText = (range: PreparedRange): string => {
  if (range.closeText === null) range.closeText = `Until ${formatHhmm(range.close)}`;
  return range.closeText;
};

const getOpenText = (range: PreparedRange): string => {
  if (range.openText === null) range.openText = `Opens at ${formatHhmm(range.open)}`;
  return range.openText;
};

const getTomorrowOpen = (place: PreparedPlace, day: PreparedDay, dayIndex: number): boolean => {
  if (day.tomorrowOpen === null) {
    day.tomorrowOpen = getOpenRanges(place.raw.hours, WEEKDAYS[(dayIndex + 1) % 7]) !== null;
  }
  return day.tomorrowOpen;
};

const evaluateMeal = (hall: PreparedPlace, tick: CentralTick): WidgetMeal => {
  const link = hall.link as string;
  if (!hall.forceClose) {
    const todayDishes = hall.dishesByDate[tick.dateIdx];
    let laterMeal: PreparedMeal | null = null;
    let laterDishes: string[] | null = null;
    for (let i = 0; i < hall.meals.length; i++) {
      const dishes = todayDishes[i];
      if (!dishes) continue;
      const meal = hall.meals[i];
      if (tick.minutes >= meal.startMin && tick.minutes < meal.endMin) {
        return {
          hall: hall.name,
          label: hall.label,
          link,
          meal: meal.name,
          time: meal.untilText,
          left: clamp((meal.endMin - tick.minutes) / meal.span),
          serving: true,
          dishes,
        };
      }
      if (laterMeal === null && meal.startMin > tick.minutes) {
        laterMeal = meal;
        laterDishes = dishes;
      }
    }
    if (laterMeal && laterDishes) {
      return {
        hall: hall.name,
        label: hall.label,
        link,
        meal: laterMeal.name,
        time: laterMeal.atText,
        left: 1,
        serving: false,
        dishes: laterDishes,
      };
    }
  }

  const tomorrowDishes = hall.dishesByDate[tick.tomorrowIdx];
  for (let i = 0; i < hall.meals.length; i++) {
    const dishes = tomorrowDishes[i];
    if (dishes) {
      return {
        hall: hall.name,
        label: hall.label,
        link,
        meal: hall.meals[i].name,
        time: hall.meals[i].tomorrowAtText,
        left: 1,
        serving: false,
        dishes,
      };
    }
  }

  return {
    hall: hall.name,
    label: hall.label,
    link,
    meal: 'No menu',
    time: '',
    left: 0,
    serving: false,
    dishes: [],
  };
};

const hasFav = (list: WidgetFavorite[], dish: string, hall: string): boolean => {
  for (const item of list) {
    if (item.dish === dish && item.hall === hall) return true;
  }
  return false;
};

const evaluateFavorites = (prepared: PreparedTimeline, tick: CentralTick): WidgetFavorite[] => {
  const candidates = prepared.favoritesByDateIdx[tick.dateIdx];
  if (candidates.length === 0) return [];
  const minutes = tick.minutes;
  const out: WidgetFavorite[] = [];
  const later: PreparedFavorite[] = [];

  for (const fav of candidates) {
    if (fav.hasMeal && fav.endMin <= minutes) continue;
    if (fav.hasMeal && minutes >= fav.startMin) {
      if (!hasFav(out, fav.dish, fav.hall)) {
        out.push({
          dish: fav.dish,
          hall: fav.hall,
          time: 'Now',
          now: true,
          link: getLink(prepared.scheme, fav.place),
        });
        if (out.length === WIDGET_FAVORITE_LIMIT) return out;
      }
    } else {
      later.push(fav);
    }
  }

  for (let i = 0; i < later.length && out.length < WIDGET_FAVORITE_LIMIT; i++) {
    const fav = later[i];
    if (hasFav(out, fav.dish, fav.hall)) continue;
    out.push({
      dish: fav.dish,
      hall: fav.hall,
      time: fav.hasMeal ? fav.startText : '',
      now: false,
      link: getLink(prepared.scheme, fav.place),
    });
  }
  return out;
};

export const evaluateSnapshot = (prepared: PreparedTimeline, tick: CentralTick): WidgetSnapshot => {
  const rank0: WidgetPlace[] = [];
  const rank1: { opensAt: number; index: number; item: WidgetPlace }[] = [];
  const rank2: WidgetPlace[] = [];
  const halls: WidgetPlace[] = [];
  const minutes = tick.minutes;
  let openCount = 0;

  for (let i = 0; i < prepared.places.length; i++) {
    const place = prepared.places[i];
    const day = place.days[tick.dateIdx];
    let openRange: PreparedRange | null = null;
    if (!place.forceClose && day.serves) {
      for (const range of day.ranges) {
        if (minutes >= range.openMin && minutes < range.closeMin) {
          openRange = range;
          break;
        }
      }
    }

    if (openRange !== null) {
      openCount++;
      if (!place.isHall && rank0.length >= WIDGET_PLACE_LIMIT) continue;
      const remaining = openRange.closeMin - minutes;
      const item: WidgetPlace = {
        name: place.name,
        label: place.label,
        tone: remaining <= WIDGET_CLOSING_SOON_MINUTES ? 'soon' : 'open',
        time: getCloseText(openRange),
        left: clamp(remaining / openRange.span),
        link: getLink(prepared.scheme, place),
      };
      if (place.isHall) halls.push(item);
      if (rank0.length < WIDGET_PLACE_LIMIT) rank0.push(item);
      continue;
    }

    if (!place.isHall && rank0.length >= WIDGET_PLACE_LIMIT) continue;

    if (place.forceClose) {
      if (place.isHall || rank0.length + rank1.length + rank2.length < WIDGET_PLACE_LIMIT) {
        const item: WidgetPlace = {
          name: place.name,
          label: place.label,
          tone: 'closed',
          time: 'Closed',
          left: 0,
          link: getLink(prepared.scheme, place),
        };
        if (place.isHall) halls.push(item);
        if (rank0.length + rank1.length + rank2.length < WIDGET_PLACE_LIMIT) rank2.push(item);
      }
      continue;
    }

    let nextToday: PreparedRange | null = null;
    for (const range of day.opens) {
      if (range.openMin > minutes) {
        nextToday = range;
        break;
      }
    }

    if (nextToday !== null && day.serves) {
      const item: WidgetPlace = {
        name: place.name,
        label: place.label,
        tone: 'closed',
        time: getOpenText(nextToday),
        left: 0,
        link: getLink(prepared.scheme, place),
      };
      if (place.isHall) halls.push(item);
      rank1.push({ opensAt: nextToday.openMin, index: i, item });
      continue;
    }

    if (place.isHall || rank0.length + rank1.length + rank2.length < WIDGET_PLACE_LIMIT) {
      const time =
        nextToday === null && getTomorrowOpen(place, day, tick.dayIndex)
          ? 'Opens tomorrow'
          : 'Closed today';
      const item: WidgetPlace = {
        name: place.name,
        label: place.label,
        tone: 'closed',
        time,
        left: 0,
        link: getLink(prepared.scheme, place),
      };
      if (place.isHall) halls.push(item);
      if (rank0.length + rank1.length + rank2.length < WIDGET_PLACE_LIMIT) rank2.push(item);
    }
  }

  const places = rank0;
  if (places.length < WIDGET_PLACE_LIMIT) {
    if (rank1.length > 1) rank1.sort((a, b) => a.opensAt - b.opensAt || a.index - b.index);
    for (let i = 0; i < rank1.length && places.length < WIDGET_PLACE_LIMIT; i++) {
      places.push(rank1[i].item);
    }
    for (let i = 0; i < rank2.length && places.length < WIDGET_PLACE_LIMIT; i++) {
      places.push(rank2[i]);
    }
  }

  const meals: WidgetMeal[] = new Array(prepared.halls.length);
  for (let i = 0; i < prepared.halls.length; i++) {
    meals[i] = evaluateMeal(prepared.halls[i], tick);
  }

  return {
    places,
    halls,
    openCount,
    meals,
    favorites: evaluateFavorites(prepared, tick),
    homeLink: prepared.homeLink,
    favoritesLink: prepared.favoritesLink,
  };
};

const samePlace = (a: WidgetPlace, b: WidgetPlace) =>
  a.name === b.name &&
  a.label === b.label &&
  a.tone === b.tone &&
  a.time === b.time &&
  a.link === b.link;

export const sameWithoutProgress = (a: WidgetSnapshot, b: WidgetSnapshot): boolean => {
  if (
    a.openCount !== b.openCount ||
    a.places.length !== b.places.length ||
    a.halls.length !== b.halls.length ||
    a.meals.length !== b.meals.length ||
    a.favorites.length !== b.favorites.length
  ) {
    return false;
  }
  for (let i = 0; i < a.places.length; i++) {
    if (!samePlace(a.places[i], b.places[i])) return false;
  }
  for (let i = 0; i < a.halls.length; i++) {
    if (!samePlace(a.halls[i], b.halls[i])) return false;
  }
  for (let i = 0; i < a.meals.length; i++) {
    const ma = a.meals[i];
    const mb = b.meals[i];
    if (
      ma.hall !== mb.hall ||
      ma.label !== mb.label ||
      ma.meal !== mb.meal ||
      ma.time !== mb.time ||
      ma.serving !== mb.serving ||
      ma.link !== mb.link ||
      ma.dishes.length !== mb.dishes.length
    ) {
      return false;
    }
    for (let d = 0; d < ma.dishes.length; d++) {
      if (ma.dishes[d] !== mb.dishes[d]) return false;
    }
  }
  for (let i = 0; i < a.favorites.length; i++) {
    const fa = a.favorites[i];
    const fb = b.favorites[i];
    if (
      fa.dish !== fb.dish ||
      fa.hall !== fb.hall ||
      fa.time !== fb.time ||
      fa.now !== fb.now ||
      fa.link !== fb.link
    ) {
      return false;
    }
  }
  return true;
};
