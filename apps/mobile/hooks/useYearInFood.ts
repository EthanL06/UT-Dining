import { readFeatureSwitches, YEAR_IN_FOOD_YEAR, yourYear } from '@ut-dining/core';
import { useMemo } from 'react';
import { useMealPlanStore } from '~/store/useMealPlanStore';
import { getTodayInCentralTime } from '~/utils/date';
import { mealPlanCountForYear, type SwitchState, type YourYearState } from '~/utils/yearInFoodView';
import { useAppInformation } from './useAppInformation';
import { useFavoritesList, useTodaysFavoriteMenuRows } from './useFavorites';

export const useYearInFoodSwitch = (): SwitchState => {
  const { data, status } = useAppInformation();
  if (status === 'pending') return 'loading';
  return readFeatureSwitches(data?.feature_switches).year_in_food ? 'on' : 'off';
};

export const useYourYear = (): YourYearState => {
  const { favorites, loadedAt } = useFavoritesList();
  const plans = useMealPlanStore((state) => state.plans);
  const names = useMemo(() => [...new Set(favorites.map((item) => item.name))], [favorites]);
  const rows = useTodaysFavoriteMenuRows(names, getTodayInCentralTime());
  if (!loadedAt) return { status: 'loading' };
  return {
    status: 'ready',
    you: yourYear({
      favorites: favorites.length,
      onToday: new Set(rows.map((row) => row.name)).size,
      mealPlan: mealPlanCountForYear(plans, YEAR_IN_FOOD_YEAR),
    }),
  };
};
