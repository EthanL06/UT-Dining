import { formatCentral, formatCentralDateKey } from './central-time.ts';
import { likedPercent, ratingCount } from './dish-ratings.ts';

export type DishRenameCandidate = {
  dish_id: number;
  dish_name: string;
  halls: string[];
  first_served: string;
  other_dish_id: number;
  other_name: string;
  other_halls: string[];
  other_last_served: string;
  liked: number;
  total: number;
  recipe: string;
};

export type LinkedDish = {
  dish_id: number;
  dish_name: string;
  linked_to: number;
  linked_to_name: string;
  linked_at: string | null;
  linked_by: string | null;
};

export type DishLinkResult = 'linked' | 'unlinked' | 'dismissed' | 'not_found' | 'invalid';

const DISH_LINK_RESULTS: readonly DishLinkResult[] = [
  'linked',
  'unlinked',
  'dismissed',
  'not_found',
  'invalid',
];

export const toDishLinkResult = (value: unknown): DishLinkResult => {
  const result = DISH_LINK_RESULTS.find((item) => item === value);
  if (!result) throw new Error(`Unexpected dish link result ${String(value)}`);
  return result;
};

const DINING_SUFFIX = ' dining';

export const shortHallName = (name: string): string =>
  name.toLowerCase().endsWith(DINING_SUFFIX)
    ? name.slice(0, -DINING_SUFFIX.length).trimEnd()
    : name;

const hallList = (halls: readonly string[]): string => halls.map(shortHallName).join(', ');

const shortDate = (dateKey: string): string =>
  formatCentralDateKey(dateKey, { month: 'short', day: 'numeric' });

export const renameNewLine = (candidate: DishRenameCandidate): string =>
  `${hallList(candidate.halls)} · since ${shortDate(candidate.first_served)}`;

export const renameOldLine = (candidate: DishRenameCandidate): string =>
  `${hallList(candidate.other_halls)} · last ${shortDate(candidate.other_last_served)}`;

export const renameScoreLine = (candidate: DishRenameCandidate): string =>
  `${likedPercent(candidate)}% · ${ratingCount(candidate.total)}`;

export const renameKey = (candidate: DishRenameCandidate): string =>
  `${candidate.dish_id}>${candidate.other_dish_id}`;

export const linkedLine = (dish: LinkedDish): string => {
  const when = dish.linked_at
    ? `Linked ${formatCentral(dish.linked_at, { month: 'short', day: 'numeric' })}`
    : 'Linked';
  return dish.linked_by ? `${when} by ${dish.linked_by}` : when;
};

export const dishLinkMessage = (
  result: DishLinkResult,
  names: { dish: string; other?: string },
): string => {
  switch (result) {
    case 'linked':
      return `${names.dish} now shows the score of ${names.other ?? 'the older dish'}.`;
    case 'unlinked':
      return `${names.dish} has its own score again.`;
    case 'dismissed':
      return `${names.dish} keeps its own score.`;
    case 'not_found':
      return `${names.dish} is no longer on the list. Refresh to see the latest.`;
    case 'invalid':
      return `${names.dish} can't be linked there. Link it to a dish that isn't linked itself.`;
  }
};
