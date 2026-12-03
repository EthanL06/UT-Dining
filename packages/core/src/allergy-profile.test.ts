import { describe, expect, it } from 'vitest';
import {
  type AllergyProfile,
  allergyProfileSummary,
  conflictText,
  EMPTY_ALLERGY_PROFILE,
  getAllergenConflicts,
  hasAllergyProfile,
  isHiddenByProfile,
  isHidingAllergies,
  parseAllergyProfile,
  toggleProfileKey,
} from './allergy-profile.ts';

const profile = (patch: Partial<AllergyProfile>): AllergyProfile => ({
  ...EMPTY_ALLERGY_PROFILE,
  ...patch,
});

describe('getAllergenConflicts', () => {
  it('says nothing without a profile, even for dishes without data', () => {
    expect(getAllergenConflicts(null, EMPTY_ALLERGY_PROFILE)).toEqual({ kind: 'none' });
    expect(getAllergenConflicts({ milk: true }, EMPTY_ALLERGY_PROFILE)).toEqual({ kind: 'none' });
  });

  it('treats a dish without allergen data as unknown, never safe', () => {
    const avoidMilk = profile({ avoid: ['milk'] });
    expect(getAllergenConflicts(undefined, avoidMilk)).toEqual({ kind: 'unknown' });
    expect(getAllergenConflicts({}, avoidMilk)).toEqual({ kind: 'unknown' });
    expect(getAllergenConflicts({ milk: null, soy: null }, avoidMilk)).toEqual({ kind: 'unknown' });
  });

  it('lists every avoided allergen in a fixed order', () => {
    const result = getAllergenConflicts(
      { wheat: true, soy: true, milk: false, egg: true },
      profile({ avoid: ['wheat', 'soy', 'milk'] }),
    );
    expect(result).toEqual({ kind: 'conflict', allergens: ['soy', 'wheat'], diets: [] });
  });

  it('passes a dish whose flags are known and clear', () => {
    expect(getAllergenConflicts({ milk: false, soy: false }, profile({ avoid: ['milk'] }))).toEqual(
      { kind: 'none' },
    );
  });

  it('flags dishes not marked with a chosen diet, counting vegan as vegetarian', () => {
    const vegetarian = profile({ diets: ['vegetarian'] });
    expect(getAllergenConflicts({ vegan: true }, vegetarian)).toEqual({ kind: 'none' });
    expect(getAllergenConflicts({ beef: true, vegetarian: false }, vegetarian)).toEqual({
      kind: 'conflict',
      allergens: [],
      diets: ['vegetarian'],
    });
    expect(getAllergenConflicts({ vegetarian: true }, profile({ diets: ['vegan'] }))).toEqual({
      kind: 'conflict',
      allergens: [],
      diets: ['vegan'],
    });
  });
});

describe('isHiddenByProfile', () => {
  it('hides only matching dishes and only when hiding is on', () => {
    const avoid = profile({ avoid: ['peanuts'] });
    expect(isHiddenByProfile({ peanuts: true }, avoid)).toBe(false);
    expect(isHiddenByProfile({ peanuts: true }, { ...avoid, hideMatches: true })).toBe(true);
    expect(isHiddenByProfile(null, { ...avoid, hideMatches: true })).toBe(false);
    expect(isHidingAllergies({ ...avoid, hideMatches: true })).toBe(true);
    expect(isHidingAllergies({ ...EMPTY_ALLERGY_PROFILE, hideMatches: true })).toBe(false);
  });
});

describe('conflictText', () => {
  it('writes the warning in plain words', () => {
    expect(conflictText({ kind: 'none' })).toBeNull();
    expect(conflictText({ kind: 'unknown' })).toBe('No allergen info');
    expect(conflictText({ kind: 'conflict', allergens: ['soy'], diets: [] })).toBe('Contains soy');
    expect(conflictText({ kind: 'conflict', allergens: ['soy', 'wheat'], diets: [] })).toBe(
      'Contains soy and wheat',
    );
    expect(
      conflictText({ kind: 'conflict', allergens: ['milk', 'egg', 'tree_nuts'], diets: [] }),
    ).toBe('Contains milk, eggs and tree nuts');
    expect(conflictText({ kind: 'conflict', allergens: [], diets: ['halal'] })).toBe(
      'Not marked halal',
    );
    expect(conflictText({ kind: 'conflict', allergens: ['pork'], diets: ['halal'] })).toBe(
      'Contains pork, not marked halal',
    );
  });
});

describe('allergyProfileSummary', () => {
  it('fits the profile in a Settings row', () => {
    expect(allergyProfileSummary(EMPTY_ALLERGY_PROFILE)).toBe('None');
    expect(allergyProfileSummary(profile({ avoid: ['peanuts', 'milk'] }))).toBe('Milk, Peanuts');
    expect(allergyProfileSummary(profile({ avoid: ['peanuts', 'milk'], diets: ['vegan'] }))).toBe(
      'Milk, Peanuts +1',
    );
  });
});

describe('parseAllergyProfile', () => {
  it('keeps only known keys from saved data', () => {
    expect(parseAllergyProfile(undefined)).toEqual(EMPTY_ALLERGY_PROFILE);
    expect(
      parseAllergyProfile({ avoid: ['milk', 'gluten'], diets: ['vegan', 'keto'], hideMatches: 1 }),
    ).toEqual({ avoid: ['milk'], diets: ['vegan'], hideMatches: false });
  });
});

describe('hasAllergyProfile and toggleProfileKey', () => {
  it('adds and removes keys', () => {
    expect(hasAllergyProfile(EMPTY_ALLERGY_PROFILE)).toBe(false);
    expect(toggleProfileKey(['milk'], 'soy')).toEqual(['milk', 'soy']);
    expect(toggleProfileKey(['milk', 'soy'], 'milk')).toEqual(['soy']);
  });
});
