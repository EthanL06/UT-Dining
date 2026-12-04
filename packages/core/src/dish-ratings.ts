export type DishVote = 1 | -1;

export type DishScore = { liked: number; total: number };

export type DishRatingView =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'few'; vote: DishVote | null }
  | { kind: 'scored'; percent: number; total: number; vote: DishVote | null };

export type MenuScoreView = { kind: 'none' } | { kind: 'score'; percent: number };

export const MENU_SCORE_FLOOR = 50;

export const normalizeDishName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLowerCase();

export const dishScoreKey = (locationId: string, dishName: string): string =>
  `${locationId}|${normalizeDishName(dishName)}`;

export const rankedFooter = (minRatings: number): string =>
  minRatings === 1
    ? 'Dishes with at least one counted vote.'
    : `Dishes with ${minRatings} or more counted votes.`;

export const ratingCount = (total: number): string =>
  `${total} ${total === 1 ? 'rating' : 'ratings'}`;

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
  if (!input.score || input.score.total === 0) return { kind: 'few', vote: input.vote };
  return {
    kind: 'scored',
    percent: likedPercent(input.score),
    total: input.score.total,
    vote: input.vote,
  };
};

export const menuScoreView = (score: DishScore | undefined): MenuScoreView => {
  if (!score || score.total === 0) return { kind: 'none' };
  const percent = likedPercent(score);
  if (percent < MENU_SCORE_FLOOR) return { kind: 'none' };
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

export const dishRatingsReport = (
  rows: readonly AdminDishScoreRow[],
  minRatings: number,
): DishRatingsReport => {
  const ranked = rows
    .filter((row) => row.total >= minRatings)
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
    .filter((row) => row.total >= minRatings && row.total_last_day >= SWING_MIN_LAST_DAY)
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
