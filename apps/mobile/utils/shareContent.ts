import {
  dishShareMessage,
  dishShareTarget,
  eventAnchor,
  formatCentralDateKey,
  menuShareMessage,
  menuShareTarget,
  placeShareMessage,
  placeShareTarget,
  roundShareNumber,
  SHARE_ORIGIN,
  type ShareTarget,
  shareUrl,
} from '@ut-dining/core';
import { type YearCard, yearCardUrl } from '@ut-dining/core/year-in-food';
import type * as schema from '~/services/database/schema';
import { formatTimeFromNumber, getTodaySchedule, isLocationOpen } from '~/utils/time';

export type ShareFact = { value: string; label: string };

type Common = { target: ShareTarget; url: string; message: string };

export type ShareContent =
  | (Common & {
      kind: 'dish';
      name: string;
      eyebrow: string;
      facts: ShareFact[];
    })
  | (Common & {
      kind: 'menu';
      location: string;
      eyebrow: string;
      dishes: string[];
      more: number;
    })
  | (Common & {
      kind: 'place';
      location: string;
      hours: string;
      openNow: boolean;
    })
  | { kind: 'year'; url: string; message: string; card: YearCard }
  | {
      kind: 'event';
      url: string;
      message: string;
      title: string;
      eyebrow: string;
      place: string | null;
    };

export const SHARE_KIND_TITLE: Record<ShareContent['kind'], string> = {
  dish: 'Share Dish',
  menu: 'Share Menu',
  place: 'Share Place',
  year: 'Share Card',
  event: 'Share Event',
};

const eventDayText = (day: string) =>
  day === 'Today' || day === 'Tomorrow' ? day.toLowerCase() : `on ${day}`;

export const eventShareContent = (event: {
  key: string;
  title: string;
  day: string;
  times: string;
  place: string | null;
}): ShareContent => {
  const url = `${SHARE_ORIGIN}/events/#${eventAnchor(event.key)}`;
  const where = event.place ? ` at ${event.place}` : '';
  return {
    kind: 'event',
    url,
    message: `${event.title}, ${eventDayText(event.day)}${where} ${url}`,
    title: event.title,
    eyebrow: `${event.day} · ${event.times}`,
    place: event.place,
  };
};

export const yearShareContent = (card: YearCard): ShareContent => {
  const url = yearCardUrl(card.id);
  return { kind: 'year', card, url, message: `${card.shareTitle} ${url}` };
};

const shortDay = (date: string) =>
  formatCentralDateKey(date, { weekday: 'short', month: 'short', day: 'numeric' });

export const dishShareContent = (
  dish: {
    name: string;
    location: string;
    meal: string;
    date: string;
    nutrition?: {
      calories?: string | null;
      protein?: string | null;
      total_carbohydrates?: string | null;
    } | null;
  },
  today: string,
): ShareContent => {
  const target = dishShareTarget(dish);
  const facts = [
    { value: roundShareNumber(dish.nutrition?.calories), label: 'cal' },
    { value: roundShareNumber(dish.nutrition?.protein), label: 'protein' },
    { value: roundShareNumber(dish.nutrition?.total_carbohydrates), label: 'carbs' },
  ].flatMap((fact) => (fact.value ? [{ value: fact.value, label: fact.label }] : []));
  const url = shareUrl(target);
  return {
    kind: 'dish',
    target,
    url,
    message: `${dishShareMessage(dish, today)} ${url}`,
    name: dish.name,
    eyebrow: `${dish.location} · ${dish.meal} · ${shortDay(dish.date)}`,
    facts,
  };
};

export const menuFoodNames = (
  categories: { category_title: string | null; food_items: { name: string | null }[] }[],
) =>
  categories.map((category) => ({
    title: category.category_title ?? '',
    foods: category.food_items.flatMap((food) => (food.name ? [food.name] : [])),
  }));

export const MENU_CARD_DISHES = 4;

export const menuShareContent = (
  menu: { location: string; meal: string; date: string; categories: { foods: string[] }[] },
  today: string,
): ShareContent => {
  const target = menuShareTarget(menu);
  const total = menu.categories.reduce((sum, category) => sum + category.foods.length, 0);
  const dishes = menu.categories
    .flatMap((category) => category.foods.slice(0, 1))
    .slice(0, MENU_CARD_DISHES);
  const url = shareUrl(target);
  return {
    kind: 'menu',
    target,
    url,
    message: `${menuShareMessage(menu, today)} ${url}`,
    location: menu.location,
    eyebrow: `${menu.meal} · ${shortDay(menu.date)}`,
    dishes,
    more: Math.max(0, total - dishes.length),
  };
};

export const placeShareContent = (location: schema.Location, now: Date): ShareContent => {
  const name = location.name ?? '';
  const target = placeShareTarget(name);
  const schedule = location.force_close ? null : getTodaySchedule(location, now);
  const hours = schedule
    ? schedule.intervals
        .map(
          (interval) =>
            `${formatTimeFromNumber(interval.openTime)} to ${formatTimeFromNumber(interval.closeTime)}`,
        )
        .join(', ')
    : 'Closed today';
  const url = shareUrl(target);
  return {
    kind: 'place',
    target,
    url,
    message: `${placeShareMessage(name)} ${url}`,
    location: name,
    hours,
    openNow: isLocationOpen(location, now),
  };
};
