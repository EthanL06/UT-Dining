import { describe, expect, it } from 'vitest';
import { parseAppRating } from './app-rating';

describe('parseAppRating', () => {
  it('rounds the average to one decimal and keeps the count', () => {
    expect(
      parseAppRating({ results: [{ averageUserRating: 4.77142, userRatingCount: 70 }] }),
    ).toEqual({ rating: '4.8', count: 70 });
  });

  it('hides the rating until there are enough ratings', () => {
    expect(parseAppRating({ results: [{ averageUserRating: 5, userRatingCount: 3 }] })).toBeNull();
  });

  it('returns null for an unexpected answer', () => {
    expect(parseAppRating({ results: [] })).toBeNull();
    expect(parseAppRating({ resultCount: 0 })).toBeNull();
    expect(parseAppRating(null)).toBeNull();
    expect(
      parseAppRating({ results: [{ averageUserRating: '4.8', userRatingCount: 70 }] }),
    ).toBeNull();
  });
});
