import { describe, expect, it } from 'vitest';
import { describeTodayMenus, todayMenusNote } from './menu-copy';
import type { DayHealth } from './menu-health';

const day = (overrides: Partial<DayHealth> = {}): DayHealth => ({
  date: '2026-11-28',
  expected: 2,
  loaded: 1,
  missing: ['Kins Dining'],
  closed: ['JCL Dining'],
  complete: false,
  health: 'operational',
  ...overrides,
});

describe('describeTodayMenus', () => {
  it('counts only the places open today', () => {
    expect(describeTodayMenus(day())).toBe('1 of the 2 places open today has a menu.');
    expect(describeTodayMenus(day({ expected: 3, loaded: 2 }))).toBe(
      '2 of the 3 places open today have menus.',
    );
  });

  it('reads naturally when every open place or none has a menu', () => {
    expect(describeTodayMenus(day({ loaded: 2, missing: [], complete: true }))).toBe(
      'Both places open today have menus.',
    );
    expect(describeTodayMenus(day({ expected: 3, loaded: 3, missing: [], complete: true }))).toBe(
      'All 3 places open today have menus.',
    );
    expect(describeTodayMenus(day({ expected: 1, missing: [], complete: true }))).toBe(
      'The one place open today has a menu.',
    );
    expect(describeTodayMenus(day({ loaded: 0 }))).toBe(
      'None of the places open today have a menu yet.',
    );
    expect(describeTodayMenus(day({ expected: 0, loaded: 0 }))).toBe(
      'No places with menus are open today.',
    );
    expect(describeTodayMenus(null)).toBe('No places with menus are open today.');
  });
});

describe('todayMenusNote', () => {
  it('names closed places and places UT did not post a menu for', () => {
    expect(todayMenusNote(day())).toBe(
      "JCL Dining is closed today. UT hasn't posted a menu for Kins Dining today, so it's likely closed for a break or holiday.",
    );
    expect(todayMenusNote(day({ missing: [], closed: ['JCL Dining', 'Kins Dining', 'J2'] }))).toBe(
      'JCL Dining, Kins Dining and J2 are closed today.',
    );
  });

  it('is empty when every place is open and has a menu', () => {
    expect(todayMenusNote(day({ missing: [], closed: [] }))).toBeNull();
    expect(todayMenusNote(null)).toBeNull();
  });
});
