import { type MealTime, toMinutes } from '@ut-dining/core';

export interface CheckinFood {
  id: string;
  name: string;
  locationName: string;
  menuName: string;
  categoryName: string;
}

export interface MealCheckin {
  key: string;
  meal: string;
  locationName: string;
  foods: CheckinFood[];
}

export const mealCheckinKey = (date: string, locationName: string, meal: string) =>
  `${date}\u001f${locationName}\u001f${meal}`;

export const pickMealCheckin = ({
  date,
  today,
  nowMinutes,
  items,
  mealTimes,
  dismissed,
}: {
  date: string;
  today: string;
  nowMinutes: number;
  items: readonly CheckinFood[];
  mealTimes: Record<string, MealTime[]>;
  dismissed: ReadonlySet<string>;
}): MealCheckin | null => {
  if (date !== today) return null;
  const meals = new Map<string, CheckinFood[]>();
  for (const item of items) {
    const key = mealCheckinKey(date, item.locationName, item.menuName);
    meals.set(key, [...(meals.get(key) ?? []), item]);
  }
  let latest: { checkin: MealCheckin; end: number } | null = null;
  for (const [key, foods] of meals) {
    if (dismissed.has(key)) continue;
    const { locationName, menuName } = foods[0];
    const meal = mealTimes[locationName]?.find(
      (candidate) => candidate.name.trim().toLowerCase() === menuName.trim().toLowerCase(),
    );
    if (!meal) continue;
    const end = toMinutes(meal.end_time);
    if (nowMinutes < end) continue;
    if (latest && latest.end >= end) continue;
    latest = { checkin: { key, meal: menuName, locationName, foods }, end };
  }
  return latest?.checkin ?? null;
};
