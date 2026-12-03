import { type DishSwing, formatUsers, type RankedDish } from '@ut-dining/core';

export const dishTitle = (dish: string) =>
  dish.replace(/(^|[\s-])(\p{L})/gu, (match) => match.toUpperCase());

const votes = (count: number) => `${formatUsers(count)} ${count === 1 ? 'vote' : 'votes'}`;

export const rankedSubtitle = (dish: RankedDish) => `${dish.place} · ${votes(dish.total)}`;

export const swingSubtitle = (swing: DishSwing) =>
  `${swing.place} · ${swing.percent}% overall · ${votes(swing.lastDayTotal)} in the last day`;
