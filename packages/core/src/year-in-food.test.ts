import { describe, expect, it } from 'vitest';
import {
  blockDelays,
  countedText,
  countProgress,
  isCountable,
  PUBLIC_YEAR_CARDS,
  quizVerdict,
  storyCards,
  waitsForTap,
  YEAR_CARDS,
  yearCardUrl,
  yourYear,
} from './year-in-food.ts';

describe('yourYear', () => {
  it('skips the card for people who use neither favorites nor the meal plan', () => {
    expect(yourYear({ favorites: 0, onToday: 0, mealPlan: 0 })).toBeNull();
    expect(storyCards(null).map((card) => card.id)).not.toContain('your-year');
    expect(storyCards(null)).toHaveLength(YEAR_CARDS.length - 1);
  });

  it('leads with favorites and adds only the rows that apply', () => {
    expect(yourYear({ favorites: 14, onToday: 3, mealPlan: 0 })).toEqual({
      big: '14',
      label: 'dishes you saved as favorites',
      rows: [{ label: 'On today’s menus', value: '3' }],
    });
    expect(yourYear({ favorites: 1, onToday: 0, mealPlan: 0 })?.label).toBe(
      'dish you saved as a favorite',
    );
  });

  it('falls back to the meal plan without rows', () => {
    expect(yourYear({ favorites: 0, onToday: 2, mealPlan: 5 })).toEqual({
      big: '5',
      label: 'dishes in your meal plan',
      rows: [],
    });
  });

  it('puts the personal numbers into the story', () => {
    const you = yourYear({ favorites: 14, onToday: 3, mealPlan: 5 });
    const card = storyCards(you).find((item) => item.id === 'your-year');
    expect(card?.blocks.map((block) => block.kind)).toEqual(['head', 'big', 'line', 'rows']);
  });
});

describe('counting up', () => {
  it('counts every number in the text from 0 and keeps commas', () => {
    expect(countedText('175,612', 0)).toBe('0');
    expect(countedText('175,612', 1)).toBe('175,612');
    expect(countedText('1 in 14', 0.5)).toBe('1 in 7');
  });

  it('starts after the delay and lands exactly on 1', () => {
    expect(countProgress(100, 1400)).toBe(0);
    expect(countProgress(1400 + 900, 1400)).toBeGreaterThan(0.9);
    expect(countProgress(99999, 1400)).toBe(1);
  });

  it('counts only short numbers', () => {
    expect(isCountable('175,612')).toBe(true);
    expect(isCountable('Monday at noon')).toBe(false);
    expect(isCountable('Chick-fil-A at WCP')).toBe(false);
  });
});

describe('story flow', () => {
  it('waits on the first card, the unanswered guess and the last card', () => {
    const cards = storyCards(null);
    const guess = cards.findIndex((card) => card.id === 'guess');
    expect(waitsForTap(cards[0], 0, cards.length, false)).toBe(true);
    expect(waitsForTap(cards[guess], guess, cards.length, false)).toBe(true);
    expect(waitsForTap(cards[guess], guess, cards.length, true)).toBe(false);
    expect(waitsForTap(cards[2], 2, cards.length, false)).toBe(false);
    expect(waitsForTap(cards[cards.length - 1], cards.length - 1, cards.length, false)).toBe(true);
  });

  it('reveals the headline, then the number, then the evidence', () => {
    expect(blockDelays(YEAR_CARDS[0].blocks)).toEqual([200, 1400, 2500, 3000]);
  });

  it('says whether the guess was right', () => {
    expect(quizVerdict('noon')).toBe('You got it.');
    expect(quizVerdict('late')).toBe('Close. It was 12:00 PM.');
  });
});

describe('share links', () => {
  it('gives each public card its own page and sends personal cards to the story page', () => {
    expect(yearCardUrl('chicken')).toBe('https://utdining.app/year-in-food/2026/chicken/');
    expect(yearCardUrl('your-year')).toBe('https://utdining.app/year-in-food/2026/');
    expect(PUBLIC_YEAR_CARDS.some((card) => card.id === 'your-year')).toBe(false);
  });

  it('keeps every card id unique', () => {
    expect(new Set(YEAR_CARDS.map((card) => card.id)).size).toBe(YEAR_CARDS.length);
  });
});
