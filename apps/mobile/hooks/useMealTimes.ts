import type { MealTime } from '@ut-dining/core';
import { useMemo } from 'react';
import { useCachedMenuData } from './useCachedMenuData';

const toMealTimes = (value: unknown): MealTime[] => (Array.isArray(value) ? value : []);

export const useMealTimes = (): Record<string, MealTime[]> => {
  const { data } = useCachedMenuData();
  const locations = data?.locations;

  return useMemo(
    () =>
      Object.fromEntries(
        (locations ?? []).flatMap((location) =>
          location.name && !location.force_close
            ? [[location.name, toMealTimes(location.meal_times)]]
            : [],
        ),
      ),
    [locations],
  );
};
