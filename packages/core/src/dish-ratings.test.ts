import { describe, expect, it } from 'vitest';
import {
  dishRatingsReport,
  dishRatingView,
  dishScoreKey,
  likedPercent,
  menuScoreView,
  normalizeDishName,
  ownVoteCounted,
  withOwnVote,
} from './dish-ratings.ts';

describe('normalizeDishName', () => {
  it('trims, collapses spaces and lower-cases like normalize_dish_name in SQL', () => {
    expect(normalizeDishName('  Mac   and\tCheese ')).toBe('mac and cheese');
  });

  it('keys a dish by hall and normalized name', () => {
    expect(dishScoreKey('loc-1', 'Mac And Cheese')).toBe('loc-1|mac and cheese');
  });
});

describe('likedPercent', () => {
  it('rounds to a whole percent', () => {
    expect(likedPercent({ liked: 2, total: 3 })).toBe(67);
  });

  it('is 0 with no votes', () => {
    expect(likedPercent({ liked: 0, total: 0 })).toBe(0);
  });
});

describe('dishRatingView', () => {
  const base = { scoresLoaded: true, menuDate: '2026-12-03', today: '2026-12-03', vote: null };

  it('cannot rate a future menu', () => {
    expect(
      dishRatingView({ ...base, menuDate: '2026-12-04', score: { liked: 50, total: 50 } }),
    ).toEqual({ kind: 'unavailable' });
  });

  it('is loading before scores arrive, never few', () => {
    expect(dishRatingView({ ...base, scoresLoaded: false, score: undefined })).toEqual({
      kind: 'loading',
    });
  });

  it('shows few below 10 ratings and keeps your vote', () => {
    expect(dishRatingView({ ...base, vote: 1, score: { liked: 9, total: 9 } })).toEqual({
      kind: 'few',
      vote: 1,
    });
    expect(dishRatingView({ ...base, score: undefined })).toEqual({ kind: 'few', vote: null });
  });

  it('shows the score from 10 ratings, even under 50%', () => {
    expect(dishRatingView({ ...base, vote: -1, score: { liked: 2, total: 10 } })).toEqual({
      kind: 'scored',
      percent: 20,
      total: 10,
      vote: -1,
    });
  });

  it('allows rating past menus', () => {
    expect(
      dishRatingView({ ...base, menuDate: '2026-11-20', score: { liked: 10, total: 10 } }).kind,
    ).toBe('scored');
  });
});

describe('menuScoreView', () => {
  it('hides dishes under 10 ratings', () => {
    expect(menuScoreView({ liked: 9, total: 9 })).toEqual({ kind: 'none' });
    expect(menuScoreView(undefined)).toEqual({ kind: 'none' });
  });

  it('hides scores under 50% on the menu', () => {
    expect(menuScoreView({ liked: 4, total: 10 })).toEqual({ kind: 'none' });
    expect(menuScoreView({ liked: 5, total: 10 })).toEqual({
      kind: 'score',
      percent: 50,
    });
  });
});

describe('dishRatingsReport', () => {
  const row = (dish: string, liked: number, total: number, lastDay = { liked: 0, total: 0 }) => ({
    location_id: 'j2',
    location_name: 'J2 Dining',
    dish,
    liked,
    total,
    liked_last_day: lastDay.liked,
    total_last_day: lastDay.total,
    left_out: 1,
  });

  it('ranks dishes with 10+ counted votes and counts the rest', () => {
    const report = dishRatingsReport([
      row('eggs', 38, 40),
      row('burger', 4, 12),
      row('fries', 7, 9),
      row('lasagna', 15, 20),
    ]);
    expect(report.mostLiked.map((dish) => dish.dish)).toEqual(['eggs', 'lasagna', 'burger']);
    expect(report.leastLiked.map((dish) => dish.dish)).toEqual(['burger', 'lasagna', 'eggs']);
    expect(report).toMatchObject({ dishes: 4, votes: 81, leftOut: 4 });
  });

  it('flags a dish whose last day differs from its score by 15 points or more', () => {
    const report = dishRatingsReport([
      row('eggs', 38, 40, { liked: 1, total: 6 }),
      row('lasagna', 15, 20, { liked: 4, total: 6 }),
      row('rice', 9, 10, { liked: 0, total: 4 }),
    ]);
    expect(report.swings).toEqual([
      expect.objectContaining({ dish: 'eggs', percent: 95, lastDayPercent: 17, change: -78 }),
    ]);
  });
});

describe('withOwnVote', () => {
  it('adds your vote while the server does not count it yet', () => {
    expect(withOwnVote({ liked: 8, total: 9 }, 1, false)).toEqual({ liked: 9, total: 10 });
    expect(withOwnVote({ liked: 8, total: 9 }, -1, false)).toEqual({ liked: 8, total: 10 });
    expect(withOwnVote(undefined, 1, false)).toEqual({ liked: 1, total: 1 });
  });

  it('leaves the score alone once your votes count or you have not voted', () => {
    expect(withOwnVote({ liked: 8, total: 9 }, 1, true)).toEqual({ liked: 8, total: 9 });
    expect(withOwnVote({ liked: 8, total: 9 }, null, false)).toEqual({ liked: 8, total: 9 });
  });

  it('counts your votes once your account is over a day old', () => {
    const now = Date.parse('2026-12-03T12:00:00Z');
    expect(ownVoteCounted(null, now)).toBe(false);
    expect(ownVoteCounted(now - 23 * 3600_000, now)).toBe(false);
    expect(ownVoteCounted(now - 25 * 3600_000, now)).toBe(true);
  });
});
