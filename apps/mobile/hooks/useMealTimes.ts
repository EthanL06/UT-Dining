import type { MealTime } from '@ut-dining/core';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import * as schema from '~/services/database/schema';
import { useDatabase } from './useDatabase';

const toMealTimes = (value: unknown): MealTime[] => (Array.isArray(value) ? value : []);

export const useMealTimes = (): Record<string, MealTime[]> => {
  const db = useDatabase();
  const { data: locations } = useLiveQuery(
    db
      .select({
        name: schema.location.name,
        meal_times: schema.location.meal_times,
        force_close: schema.location.force_close,
      })
      .from(schema.location),
  );

  return useMemo(
    () =>
      Object.fromEntries(
        locations.flatMap((location) =>
          location.name && !location.force_close
            ? [[location.name, toMealTimes(location.meal_times)]]
            : [],
        ),
      ),
    [locations],
  );
};
