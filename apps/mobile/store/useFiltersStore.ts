import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  canSortPerCalorie,
  DEFAULT_MENU_SORT,
  defaultDirection,
  type MenuSort,
  parseMenuSort,
  type SortBy,
  type SortDirection,
} from '~/utils/menuSort';
import { zustandStorage } from './rnmmkv-storage';

interface AllergenFilters {
  [key: string]: boolean;
}

interface DietaryFilters {
  [key: string]: boolean;
}

export interface FiltersState {
  filters: {
    favorites: boolean;
    mealPlan: boolean;
    allergens: AllergenFilters;
    dietary: DietaryFilters;
  };
  sort: MenuSort;
  setSort: (sort: MenuSort) => void;
  setSortBy: (by: SortBy) => void;
  setSortDirection: (direction: SortDirection) => void;
  togglePerCalorie: () => void;
  toggleFavoritesFirst: () => void;
  toggleFavoriteFilter: () => void;
  toggleMealPlanFilter: () => void;
  toggleAllergenFilter: (allergen: string) => void;
  toggleDietaryFilter: (diet: string) => void;
  resetFilters: () => void;
}

export const useFiltersStore = create<FiltersState>()(
  persist(
    (set) => ({
      filters: {
        favorites: false,
        mealPlan: false,
        allergens: {},
        dietary: {},
      },
      sort: DEFAULT_MENU_SORT,

      setSort: (sort: MenuSort) => {
        set({ sort });
      },

      setSortBy: (by: SortBy) => {
        set((state) => ({
          sort: {
            ...state.sort,
            by,
            direction: defaultDirection(by),
            perCalorie: canSortPerCalorie(by) && state.sort.perCalorie,
          },
        }));
      },

      setSortDirection: (direction: SortDirection) => {
        set((state) => ({ sort: { ...state.sort, direction } }));
      },

      togglePerCalorie: () => {
        set((state) => ({ sort: { ...state.sort, perCalorie: !state.sort.perCalorie } }));
      },

      toggleFavoritesFirst: () => {
        set((state) => ({ sort: { ...state.sort, favoritesFirst: !state.sort.favoritesFirst } }));
      },

      toggleFavoriteFilter: () => {
        set((state) => ({
          filters: {
            ...state.filters,
            favorites: !state.filters.favorites,
          },
        }));
      },

      toggleMealPlanFilter: () => {
        set((state) => ({
          filters: {
            ...state.filters,
            mealPlan: !state.filters.mealPlan,
          },
        }));
      },

      toggleAllergenFilter: (allergen: string) => {
        set((state) => ({
          filters: {
            ...state.filters,
            allergens: {
              ...state.filters.allergens,
              [allergen]: !state.filters.allergens[allergen],
            },
          },
        }));
      },

      toggleDietaryFilter: (diet: string) => {
        set((state) => ({
          filters: {
            ...state.filters,
            dietary: {
              ...state.filters.dietary,
              [diet]: !state.filters.dietary[diet],
            },
          },
        }));
      },

      resetFilters: () => {
        set({
          filters: {
            favorites: false,
            mealPlan: false,
            allergens: {},
            dietary: {},
          },
          sort: DEFAULT_MENU_SORT,
        });
      },
    }),
    {
      name: 'filters-storage',
      storage: createJSONStorage(() => zustandStorage),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<FiltersState>;
        return {
          ...current,
          ...saved,
          sort: parseMenuSort(saved.sort),
        };
      },
    },
  ),
);
