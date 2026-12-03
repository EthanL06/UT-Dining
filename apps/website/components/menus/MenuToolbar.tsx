'use client';

import {
  ALLERGEN_KEYS,
  type AllergenKey,
  activeFilterCount,
  DEFAULT_MENU_SORT,
  DIET_KEYS,
  type DietKey,
  MENU_SORT_OPTIONS,
  type MenuFilters,
  type MenuSort,
  NO_MENU_FILTERS,
} from '@ut-dining/core';
import { ArrowDownUp, SlidersHorizontal, X } from 'lucide-react';
import { ALLERGEN_LABELS, DIET_LABELS } from './FoodBadges';
import { usePopover } from './usePopover';

type Props = {
  meals: string[];
  meal: string | null;
  onMeal: (meal: string) => void;
  filters: MenuFilters;
  sort: MenuSort;
  onFilters: (filters: MenuFilters) => void;
  onSort: (sort: MenuSort) => void;
};

const toggle = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="bg-bg aria-pressed:bg-accent rounded-full px-3 py-2 text-sm aria-pressed:font-semibold aria-pressed:text-white"
    >
      {children}
    </button>
  );
}

function FilterPanel({
  filters,
  sort,
  onFilters,
  onSort,
}: Omit<Props, 'meals' | 'meal' | 'onMeal'>) {
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-muted text-[13px] font-semibold">Hide Foods With</h3>
        <div className="flex flex-wrap gap-1.5">
          {ALLERGEN_KEYS.map((key: AllergenKey) => (
            <Chip
              key={key}
              pressed={filters.avoid.includes(key)}
              onClick={() => onFilters({ ...filters, avoid: toggle(filters.avoid, key) })}
            >
              {ALLERGEN_LABELS[key]}
            </Chip>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-muted text-[13px] font-semibold">Only Show</h3>
        <div className="flex flex-wrap gap-1.5">
          {DIET_KEYS.map((key: DietKey) => (
            <Chip
              key={key}
              pressed={filters.diets.includes(key)}
              onClick={() => onFilters({ ...filters, diets: toggle(filters.diets, key) })}
            >
              {DIET_LABELS[key]}
            </Chip>
          ))}
          <Chip
            pressed={filters.favoritesOnly}
            onClick={() => onFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })}
          >
            Favorites
          </Chip>
          <Chip
            pressed={filters.mealPlanOnly}
            onClick={() => onFilters({ ...filters, mealPlanOnly: !filters.mealPlanOnly })}
          >
            Meal Plan
          </Chip>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-muted text-[13px] font-semibold">Sort By</h3>
        <div className="flex flex-wrap gap-1.5">
          {MENU_SORT_OPTIONS.map((option) => (
            <Chip
              key={option.by}
              pressed={sort.by === option.by}
              onClick={() => onSort({ by: option.by, direction: option.direction })}
            >
              {option.label}
            </Chip>
          ))}
        </div>
        {sort.by !== 'menu' && (
          <div className="bg-bg grid grid-cols-2 rounded-full p-1 text-sm">
            {(['desc', 'asc'] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                aria-pressed={sort.direction === direction}
                onClick={() => onSort({ ...sort, direction })}
                className="aria-pressed:bg-tile rounded-full py-1.5 aria-pressed:font-semibold aria-pressed:shadow-sm"
              >
                {direction === 'desc' ? 'High to Low' : 'Low to High'}
              </button>
            ))}
          </div>
        )}
      </section>
      <button
        type="button"
        onClick={() => {
          onFilters(NO_MENU_FILTERS);
          onSort(DEFAULT_MENU_SORT);
        }}
        className="text-accent-text self-start text-sm font-semibold"
      >
        Reset
      </button>
    </div>
  );
}

export function MenuToolbar(props: Props) {
  const { meals, meal, onMeal, filters, sort, onFilters, onSort } = props;
  const { open, setOpen, box } = usePopover();
  const count = activeFilterCount(filters, sort);

  const chips = [
    ...filters.avoid.map((key) => ({
      key,
      label: `No ${ALLERGEN_LABELS[key]}`,
      clear: () => onFilters({ ...filters, avoid: filters.avoid.filter((entry) => entry !== key) }),
    })),
    ...filters.diets.map((key) => ({
      key,
      label: DIET_LABELS[key],
      clear: () => onFilters({ ...filters, diets: filters.diets.filter((entry) => entry !== key) }),
    })),
    ...(filters.favoritesOnly
      ? [
          {
            key: 'favorites',
            label: 'Favorites',
            clear: () => onFilters({ ...filters, favoritesOnly: false }),
          },
        ]
      : []),
    ...(filters.mealPlanOnly
      ? [
          {
            key: 'meal-plan',
            label: 'Meal Plan',
            clear: () => onFilters({ ...filters, mealPlanOnly: false }),
          },
        ]
      : []),
  ];
  const sortLabel = MENU_SORT_OPTIONS.find((option) => option.by === sort.by)?.label;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {meals.length > 0 && (
        <fieldset className="bg-line/70 flex rounded-full p-1">
          <legend className="sr-only">Meal</legend>
          {meals.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === meal}
              onClick={() => onMeal(name)}
              className="aria-pressed:bg-tile rounded-full px-4 py-2 aria-pressed:font-semibold aria-pressed:shadow-sm sm:px-5"
            >
              {name}
            </button>
          ))}
        </fieldset>
      )}
      <div ref={box} className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="bg-tile flex h-10 items-center gap-1.5 rounded-full px-3.5"
        >
          <SlidersHorizontal size={16} aria-hidden />
          Filters
          {count > 0 && (
            <span className="bg-accent rounded-full px-1.75 text-xs font-semibold text-white">
              {count}
            </span>
          )}
        </button>
        {open && (
          <div className="bg-tile absolute top-full left-0 z-30 mt-2 w-[min(360px,calc(100vw-48px))] rounded-3xl p-5 shadow-xl">
            <FilterPanel filters={filters} sort={sort} onFilters={onFilters} onSort={onSort} />
          </div>
        )}
      </div>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.clear}
          className="bg-accent-soft text-accent-text flex h-10 items-center gap-1 rounded-full px-3.5 font-semibold"
        >
          {chip.label}
          <X size={14} aria-label="Remove" />
        </button>
      ))}
      {sort.by !== 'menu' && (
        <button
          type="button"
          onClick={() => onSort(DEFAULT_MENU_SORT)}
          className="bg-tile text-accent-text flex h-10 items-center gap-1.5 rounded-full px-3.5 font-semibold"
        >
          <ArrowDownUp size={15} aria-hidden />
          {sortLabel}
          <X size={14} aria-label="Remove" />
        </button>
      )}
    </div>
  );
}
