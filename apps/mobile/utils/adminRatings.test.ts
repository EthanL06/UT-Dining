import { describe, expect, it } from 'vitest';
import { dishTitle, rankedSubtitle, swingSubtitle } from './adminRatings';

const dish = { key: 'j2|tacos', place: 'J2 Dining', dish: 'tacos', percent: 80, total: 1 };

describe('dishTitle', () => {
  it('capitalizes each word of a stored dish name', () => {
    expect(dishTitle('grilled chicken with rice')).toBe('Grilled Chicken With Rice');
    expect(dishTitle('stir-fry tofu')).toBe('Stir-Fry Tofu');
    expect(dishTitle('crème brûlée')).toBe('Crème Brûlée');
  });
});

describe('rankedSubtitle', () => {
  it('names the place and the vote count', () => {
    expect(rankedSubtitle(dish)).toBe('J2 Dining · 1 vote');
    expect(rankedSubtitle({ ...dish, total: 1200 })).toBe('J2 Dining · 1,200 votes');
  });
});

describe('swingSubtitle', () => {
  it('compares the overall score with the last day', () => {
    expect(
      swingSubtitle({ ...dish, total: 40, lastDayPercent: 20, lastDayTotal: 12, change: -60 }),
    ).toBe('J2 Dining · 80% overall · 12 votes in the last day');
  });
});
