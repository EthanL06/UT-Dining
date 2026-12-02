import { centralDateTimeToInstant, type MealTime } from '@ut-dining/core';
import { MEAL_REMINDER_KIND } from './inbox';
import { formatTimeFromNumber } from './time';

export const MEAL_REMINDER_LEAD_MINUTES = 30;
export const MAX_MEAL_REMINDERS = 20;

export interface PlannedFood {
  name: string;
  locationName: string;
  menuName: string;
}

export interface MealReminder {
  id: string;
  at: Date;
  title: string;
  body: string;
  data: { type: string; audience: 'personal'; redirect_url: string };
}

const foodList = (names: string[]) => {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
};

export const planMealReminders = ({
  plans,
  mealTimes,
  today,
  now,
}: {
  plans: Record<string, PlannedFood[]>;
  mealTimes: Record<string, MealTime[]>;
  today: string;
  now: Date;
}): MealReminder[] => {
  const reminders: MealReminder[] = [];
  for (const date of Object.keys(plans).sort()) {
    if (date < today) continue;
    const meals = new Map<string, PlannedFood[]>();
    for (const item of plans[date]) {
      const key = `${item.locationName}\u001f${item.menuName}`;
      meals.set(key, [...(meals.get(key) ?? []), item]);
    }
    for (const items of meals.values()) {
      const { locationName, menuName } = items[0];
      const meal = mealTimes[locationName]?.find(
        (candidate) => candidate.name.trim().toLowerCase() === menuName.trim().toLowerCase(),
      );
      if (!meal) continue;
      const startsAt = centralDateTimeToInstant(date, meal.start_time);
      const at = new Date(startsAt.getTime() - MEAL_REMINDER_LEAD_MINUTES * 60_000);
      if (at.getTime() <= now.getTime()) continue;
      const names = [...new Set(items.map((item) => item.name))];
      reminders.push({
        id: `${MEAL_REMINDER_KIND}:${date}:${locationName}:${menuName}`,
        at,
        title: `${menuName} at ${locationName} starts in ${MEAL_REMINDER_LEAD_MINUTES} minutes`,
        body: `You planned ${foodList(names)}. It starts at ${formatTimeFromNumber(meal.start_time)}.`,
        data: { type: MEAL_REMINDER_KIND, audience: 'personal', redirect_url: '/meal-plan' },
      });
    }
  }
  return reminders.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_MEAL_REMINDERS);
};
