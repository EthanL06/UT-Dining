import type { MealTime } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { type CheckinFood, mealCheckinKey, pickMealCheckin } from './mealCheckin';

const food = (name: string, menuName: string, locationName = 'J2 Dining'): CheckinFood => ({
  id: `${locationName}-${menuName}-${name}`,
  name,
  locationName,
  menuName,
  categoryName: 'Grill',
});

const mealTimes: Record<string, MealTime[]> = {
  'J2 Dining': [
    { name: 'Breakfast', start_time: 700, end_time: 1030 },
    { name: 'Lunch', start_time: 1100, end_time: 1400 },
    { name: 'Dinner', start_time: 1630, end_time: 2000 },
  ],
};

const base = {
  date: '2026-12-03',
  today: '2026-12-03',
  mealTimes,
  dismissed: new Set<string>(),
};

describe('pickMealCheckin', () => {
  it('waits until the meal ends', () => {
    const items = [food('Tacos', 'Lunch')];
    expect(pickMealCheckin({ ...base, items, nowMinutes: 13 * 60 + 59 })).toBeNull();
    expect(pickMealCheckin({ ...base, items, nowMinutes: 14 * 60 })).toEqual({
      key: mealCheckinKey('2026-12-03', 'J2 Dining', 'Lunch'),
      meal: 'Lunch',
      locationName: 'J2 Dining',
      foods: items,
    });
  });

  it('picks the meal that ended last and groups its foods', () => {
    const items = [food('Eggs', 'Breakfast'), food('Tacos', 'Lunch'), food('Rice', 'Lunch')];
    const checkin = pickMealCheckin({ ...base, items, nowMinutes: 15 * 60 });
    expect(checkin?.meal).toBe('Lunch');
    expect(checkin?.foods.map((item) => item.name)).toEqual(['Tacos', 'Rice']);
  });

  it('falls back to an earlier meal once the last one is dismissed', () => {
    const items = [food('Eggs', 'Breakfast'), food('Tacos', 'Lunch')];
    const dismissed = new Set([mealCheckinKey('2026-12-03', 'J2 Dining', 'Lunch')]);
    expect(pickMealCheckin({ ...base, items, dismissed, nowMinutes: 15 * 60 })?.meal).toBe(
      'Breakfast',
    );
  });

  it('only checks in on today', () => {
    const items = [food('Tacos', 'Lunch')];
    expect(pickMealCheckin({ ...base, date: '2026-12-02', items, nowMinutes: 15 * 60 })).toBeNull();
  });

  it('skips places without meal times', () => {
    const items = [food('Latte', 'Lunch', 'Union Coffee House')];
    expect(pickMealCheckin({ ...base, items, nowMinutes: 15 * 60 })).toBeNull();
  });
});
