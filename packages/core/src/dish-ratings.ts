export type DishVote = 1 | -1;

export type DishScore = { liked: number; total: number };

export type DishRatingView =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'few'; vote: DishVote | null }
  | { kind: 'scored'; percent: number; total: number; vote: DishVote | null };

export type MenuScoreView =
  | { kind: 'none' }
  | { kind: 'score'; percent: number }
  | { kind: 'fanFavorite'; percent: number };

export const MIN_RATINGS = 10;
export const MENU_SCORE_FLOOR = 50;
export const FAN_FAVORITE_PERCENT = 85;
export const FAN_FAVORITE_MIN_RATINGS = 20;
export const FAN_FAVORITES_PER_MEAL = 2;

export const normalizeDishName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLowerCase();

export const dishScoreKey = (locationId: string, dishName: string): string =>
  `${locationId}|${normalizeDishName(dishName)}`;

export const likedPercent = (score: DishScore): number =>
  score.total > 0 ? Math.round((score.liked / score.total) * 100) : 0;

export const canRateDish = (menuDate: string, today: string): boolean => menuDate <= today;

export const dishRatingView = (input: {
  scoresLoaded: boolean;
  menuDate: string;
  today: string;
  score: DishScore | undefined;
  vote: DishVote | null;
}): DishRatingView => {
  if (!canRateDish(input.menuDate, input.today)) return { kind: 'unavailable' };
  if (!input.scoresLoaded) return { kind: 'loading' };
  if (!input.score || input.score.total < MIN_RATINGS) return { kind: 'few', vote: input.vote };
  return {
    kind: 'scored',
    percent: likedPercent(input.score),
    total: input.score.total,
    vote: input.vote,
  };
};

export const fanFavoriteNames = (
  dishes: { name: string; score: DishScore | undefined }[],
): Set<string> => {
  const ranked = dishes
    .flatMap((dish) =>
      dish.score &&
      dish.score.total >= FAN_FAVORITE_MIN_RATINGS &&
      likedPercent(dish.score) >= FAN_FAVORITE_PERCENT
        ? [{ name: normalizeDishName(dish.name), score: dish.score }]
        : [],
    )
    .sort(
      (a, b) =>
        likedPercent(b.score) - likedPercent(a.score) ||
        b.score.total - a.score.total ||
        a.name.localeCompare(b.name),
    );
  const names = new Set<string>();
  for (const dish of ranked) {
    if (names.size >= FAN_FAVORITES_PER_MEAL) break;
    names.add(dish.name);
  }
  return names;
};

export const menuScoreView = (
  name: string,
  score: DishScore | undefined,
  fanFavorites: Set<string>,
): MenuScoreView => {
  if (!score || score.total < MIN_RATINGS) return { kind: 'none' };
  const percent = likedPercent(score);
  if (percent < MENU_SCORE_FLOOR) return { kind: 'none' };
  if (fanFavorites.has(normalizeDishName(name))) return { kind: 'fanFavorite', percent };
  return { kind: 'score', percent };
};

export type AdminDishScoreRow = {
  location_id: string;
  location_name: string;
  dish: string;
  liked: number;
  total: number;
  liked_last_day: number;
  total_last_day: number;
  left_out: number;
};

export type RankedDish = {
  key: string;
  place: string;
  dish: string;
  percent: number;
  total: number;
};

export type DishSwing = RankedDish & {
  lastDayPercent: number;
  lastDayTotal: number;
  change: number;
};

export type DishRatingsReport = {
  dishes: number;
  votes: number;
  leftOut: number;
  mostLiked: RankedDish[];
  leastLiked: RankedDish[];
  swings: DishSwing[];
};

export const REPORT_LIST_SIZE = 10;
export const SWING_MIN_LAST_DAY = 5;
export const SWING_MIN_CHANGE = 15;

export const dishRatingsReport = (rows: readonly AdminDishScoreRow[]): DishRatingsReport => {
  const ranked = rows
    .filter((row) => row.total >= MIN_RATINGS)
    .map((row) => ({
      key: `${row.location_id}|${row.dish}`,
      place: row.location_name,
      dish: row.dish,
      percent: likedPercent(row),
      total: row.total,
    }));
  const byPercent = (direction: 1 | -1) => (a: RankedDish, b: RankedDish) =>
    direction * (b.percent - a.percent) || b.total - a.total || a.dish.localeCompare(b.dish);
  const swings = rows
    .filter((row) => row.total >= MIN_RATINGS && row.total_last_day >= SWING_MIN_LAST_DAY)
    .map((row) => {
      const percent = likedPercent(row);
      const lastDayPercent = likedPercent({ liked: row.liked_last_day, total: row.total_last_day });
      return {
        key: `${row.location_id}|${row.dish}`,
        place: row.location_name,
        dish: row.dish,
        percent,
        total: row.total,
        lastDayPercent,
        lastDayTotal: row.total_last_day,
        change: lastDayPercent - percent,
      };
    })
    .filter((swing) => Math.abs(swing.change) >= SWING_MIN_CHANGE)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.dish.localeCompare(b.dish));
  return {
    dishes: rows.length,
    votes: rows.reduce((sum, row) => sum + row.total, 0),
    leftOut: rows.reduce((sum, row) => sum + row.left_out, 0),
    mostLiked: [...ranked].sort(byPercent(1)).slice(0, REPORT_LIST_SIZE),
    leastLiked: [...ranked].sort(byPercent(-1)).slice(0, REPORT_LIST_SIZE),
    swings: swings.slice(0, REPORT_LIST_SIZE),
  };
};
