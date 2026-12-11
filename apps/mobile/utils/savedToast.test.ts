import { describe, expect, it } from 'vitest';
import { parseSavedToastPreview, savedToastTitle } from './savedToast';

const today = '2026-12-10';

describe('parseSavedToastPreview', () => {
  it('reads a kind and a count', () => {
    expect(parseSavedToastPreview('favorites-3', today)).toEqual({ kind: 'favorites', added: 3 });
    expect(parseSavedToastPreview('mealPlan', today)).toEqual({
      kind: 'mealPlan',
      added: 1,
      date: today,
    });
  });

  it('ignores anything else', () => {
    expect(parseSavedToastPreview(undefined, today)).toBeNull();
    expect(parseSavedToastPreview('ratings-2', today)).toBeNull();
    expect(parseSavedToastPreview('favorites-x', today)).toBeNull();
  });
});

describe('savedToastTitle', () => {
  it('confirms one favorite without a count', () => {
    expect(savedToastTitle({ kind: 'favorites', added: 1 }, today)).toBe('Added to Favorites');
  });

  it('counts several favorites picked with Select Multiple', () => {
    expect(savedToastTitle({ kind: 'favorites', added: 4 }, today)).toBe('Added 4 to Favorites');
  });

  it('says when every picked food was already a favorite', () => {
    expect(savedToastTitle({ kind: 'favorites', added: 0 }, today)).toBe('Already in Favorites');
  });

  it('confirms one food added to today’s meal plan', () => {
    expect(savedToastTitle({ kind: 'mealPlan', added: 1, date: today }, today)).toBe(
      'Added to Meal Plan',
    );
  });

  it('counts several foods added to the meal plan', () => {
    expect(savedToastTitle({ kind: 'mealPlan', added: 3, date: today }, today)).toBe(
      'Added 3 to Meal Plan',
    );
  });

  it('names the day when the plan is not today’s', () => {
    expect(savedToastTitle({ kind: 'mealPlan', added: 2, date: '2026-12-09' }, today)).toBe(
      'Added 2 to Meal Plan for Yesterday',
    );
    expect(savedToastTitle({ kind: 'mealPlan', added: 1, date: '2026-12-11' }, today)).toBe(
      'Added to Meal Plan for Tomorrow',
    );
    expect(savedToastTitle({ kind: 'mealPlan', added: 1, date: '2026-12-01' }, today)).toBe(
      'Added to Meal Plan for Dec 1',
    );
  });

  it('says when every picked food was already in the meal plan', () => {
    expect(savedToastTitle({ kind: 'mealPlan', added: 0, date: today }, today)).toBe(
      'Already in Meal Plan',
    );
  });
});
