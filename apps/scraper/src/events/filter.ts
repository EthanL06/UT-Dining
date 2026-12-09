export const FOOD_EVENT_TYPES = new Set([93, 94, 145]);

const FOOD_WORDS =
  /\b(?:pop-?ups?|dinner|breakfast|lunch|brunch|cooking|demo|kitchen|tasting|takeover|cravings?|farm stand|market|coffee|dietitians?|treats?|snacks?|cookies|dessert|food|meal|bbq|barbecue|luau|friendsgiving|feast|fest)\b/i;

const BLOCKED =
  /\b(?:student advisory committee|music on the forty|job fair|hiring|employment|ra recruitment|recruitment|move-?in|mooov-?in|info session|interest meeting|careers?)\b/i;

const CANCELLED = /cancel|postpon/i;

export interface FoodEventInput {
  title: string;
  status: string;
  tags: readonly { id: number }[];
  locationIds: readonly string[];
}

export type FoodEventVerdict = 'keep' | 'not-food' | 'blocked' | 'cancelled';

export const foodEventVerdict = (event: FoodEventInput): FoodEventVerdict => {
  if (CANCELLED.test(event.status)) return 'cancelled';
  if (BLOCKED.test(event.title)) return 'blocked';
  const typed = event.tags.some((tag) => FOOD_EVENT_TYPES.has(tag.id));
  if (typed || event.locationIds.length > 0 || FOOD_WORDS.test(event.title)) return 'keep';
  return 'not-food';
};
