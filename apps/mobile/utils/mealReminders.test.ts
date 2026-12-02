import { describe, expect, it } from 'vitest';
import { MAX_MEAL_REMINDERS, planMealReminders } from './mealReminders';

const mealTimes = {
  'J2 Dining': [
    { name: 'Breakfast', start_time: 700, end_time: 1100 },
    { name: 'Lunch', start_time: 1100, end_time: 1630 },
    { name: 'Dinner', start_time: 1630, end_time: 2200 },
  ],
};
const food = (name: string, menuName = 'Lunch', locationName = 'J2 Dining') => ({
  name,
  menuName,
  locationName,
});

describe('planMealReminders', () => {
  it('reminds 30 minutes before each planned meal, one per hall and meal', () => {
    const reminders = planMealReminders({
      plans: {
        '2026-12-02': [
          food('Pho'),
          food('Rice'),
          food('Tea'),
          food('Soup'),
          food('Pasta', 'Dinner'),
        ],
      },
      mealTimes,
      today: '2026-12-02',
      now: new Date('2026-12-02T14:00:00.000Z'),
    });
    expect(
      reminders.map((reminder) => [reminder.at.toISOString(), reminder.title, reminder.body]),
    ).toEqual([
      [
        '2026-12-02T16:30:00.000Z',
        'Lunch at J2 Dining starts in 30 minutes',
        'You planned Pho, Rice and 2 more. It starts at 11:00 AM.',
      ],
      [
        '2026-12-02T22:00:00.000Z',
        'Dinner at J2 Dining starts in 30 minutes',
        'You planned Pasta. It starts at 04:30 PM.',
      ],
    ]);
    expect(reminders[0].data).toEqual({
      type: 'meal-reminder',
      audience: 'personal',
      redirect_url: '/meal-plan',
    });
  });

  it('skips past days, meals already started and meals without set times', () => {
    const reminders = planMealReminders({
      plans: {
        '2026-12-01': [food('Old')],
        '2026-12-02': [
          food('Eggs', 'Breakfast'),
          food('Pho'),
          food('Pizza', 'Lunch', 'Jesta Pizza'),
        ],
        '2026-12-03': [food('Eggs', 'breakfast')],
      },
      mealTimes,
      today: '2026-12-02',
      now: new Date('2026-12-02T16:40:00.000Z'),
    });
    expect(reminders.map((reminder) => reminder.id)).toEqual([
      'meal-reminder:2026-12-03:J2 Dining:breakfast',
    ]);
    expect(reminders[0].at.toISOString()).toBe('2026-12-03T12:30:00.000Z');
  });

  it('keeps only the soonest reminders', () => {
    const plans = Object.fromEntries(
      Array.from({ length: 10 }, (_, day) => [
        `2026-12-${String(day + 3).padStart(2, '0')}`,
        [food('Eggs', 'Breakfast'), food('Pho'), food('Pasta', 'Dinner')],
      ]),
    );
    const reminders = planMealReminders({
      plans,
      mealTimes,
      today: '2026-12-02',
      now: new Date('2026-12-02T14:00:00.000Z'),
    });
    expect(reminders).toHaveLength(MAX_MEAL_REMINDERS);
    expect(reminders[0].id).toBe('meal-reminder:2026-12-03:J2 Dining:Breakfast');
  });
});
