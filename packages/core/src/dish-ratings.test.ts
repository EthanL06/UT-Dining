import { describe, expect, it } from 'vitest';
import {
  dishRatingsReport,
  dishRatingView,
  dishScoreKey,
  fanFavoriteNames,
  likedPercent,
  menuScoreView,
  normalizeDishName,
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

describe('fanFavoriteNames', () => {
  it('picks the top two with 85%+ and 20+ ratings', () => {
    const names = fanFavoriteNames([
      { name: 'Tacos', score: { liked: 19, total: 20 } },
      { name: 'Pizza', score: { liked: 30, total: 31 } },
      { name: 'Soup', score: { liked: 18, total: 20 } },
      { name: 'Rice', score: { liked: 19, total: 19 } },
      { name: 'Salad', score: { liked: 10, total: 20 } },
      { name: 'Bread', score: undefined },
    ]);
    expect([...names]).toEqual(['pizza', 'tacos']);
  });

  it('breaks ties by more ratings, then by name', () => {
    const names = fanFavoriteNames([
      { name: 'B', score: { liked: 20, total: 20 } },
      { name: 'A', score: { liked: 20, total: 20 } },
      { name: 'C', score: { liked: 40, total: 40 } },
    ]);
    expect([...names]).toEqual(['c', 'a']);
  });
});

describe('menuScoreView', () => {
  const favorites = new Set(['pizza']);

  it('hides dishes under 10 ratings', () => {
    expect(menuScoreView('Rice', { liked: 9, total: 9 }, favorites)).toEqual({ kind: 'none' });
    expect(menuScoreView('Rice', undefined, favorites)).toEqual({ kind: 'none' });
  });

  it('hides scores under 50% on the menu', () => {
    expect(menuScoreView('Rice', { liked: 4, total: 10 }, favorites)).toEqual({ kind: 'none' });
    expect(menuScoreView('Rice', { liked: 5, total: 10 }, favorites)).toEqual({
      kind: 'score',
      percent: 50,
    });
  });

  it('marks fan favorites', () => {
    expect(menuScoreView(' PIZZA ', { liked: 30, total: 31 }, favorites)).toEqual({
      kind: 'fanFavorite',
      percent: 97,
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
