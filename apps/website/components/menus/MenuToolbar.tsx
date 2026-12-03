'use client';

import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  type AllergenKey,
  activeFilterCount,
  DEFAULT_MENU_SORT,
  DIET_KEYS,
  DIET_LABELS,
  type DietKey,
  MENU_SORT_OPTIONS,
  type MenuFilters,
  type MenuSort,
  NO_MENU_FILTERS,
} from '@ut-dining/core';
import { ArrowDownUp, SlidersHorizontal, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { FoodFlagIcon } from '@/components/ui/FoodFlagIcon';
import { Segmented } from '@/components/ui/Segmented';
import { ToggleChip } from '@/components/ui/ToggleChip';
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

const FlagChipLabel = ({
  flag,
  children,
}: {
  flag: AllergenKey | DietKey;
  children: ReactNode;
}) => (
  <span className="-ml-1 flex items-center gap-1.5">
    <FoodFlagIcon flag={flag} className="size-4.5" />
    {children}
  </span>
);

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
            <ToggleChip
              tone="accent"
              size="sm"
              key={key}
              pressed={filters.avoid.includes(key)}
              onClick={() => onFilters({ ...filters, avoid: toggle(filters.avoid, key) })}
            >
              <FlagChipLabel flag={key}>{ALLERGEN_LABELS[key]}</FlagChipLabel>
            </ToggleChip>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-muted text-[13px] font-semibold">Only Show</h3>
        <div className="flex flex-wrap gap-1.5">
          {DIET_KEYS.map((key: DietKey) => (
            <ToggleChip
              tone="accent"
              size="sm"
              key={key}
              pressed={filters.diets.includes(key)}
              onClick={() => onFilters({ ...filters, diets: toggle(filters.diets, key) })}
            >
              <FlagChipLabel flag={key}>{DIET_LABELS[key]}</FlagChipLabel>
            </ToggleChip>
          ))}
          <ToggleChip
            tone="accent"
            size="sm"
            pressed={filters.favoritesOnly}
            onClick={() => onFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })}
          >
            Favorites
          </ToggleChip>
          <ToggleChip
            tone="accent"
            size="sm"
            pressed={filters.mealPlanOnly}
            onClick={() => onFilters({ ...filters, mealPlanOnly: !filters.mealPlanOnly })}
          >
            Meal Plan
          </ToggleChip>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-muted text-[13px] font-semibold">Sort By</h3>
        <div className="flex flex-wrap gap-1.5">
          {MENU_SORT_OPTIONS.map((option) => (
            <ToggleChip
              tone="accent"
              size="sm"
              key={option.by}
              pressed={sort.by === option.by}
              onClick={() => onSort({ by: option.by, direction: option.direction })}
            >
              {option.label}
            </ToggleChip>
          ))}
        </div>
        {sort.by !== 'menu' && (
          <Segmented
            legend="Sort direction"
            size="sm"
            fill
            options={[
              { value: 'desc', label: 'High to Low' },
              { value: 'asc', label: 'Low to High' },
            ]}
            value={sort.direction}
            onChange={(direction) => onSort({ ...sort, direction })}
          />
        )}
      </section>
      <button
        type="button"
        onClick={() => {
          onFilters(NO_MENU_FILTERS);
          onSort(DEFAULT_MENU_SORT);
        }}
        className="press text-accent-text self-start text-sm font-semibold"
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
        <Segmented
          legend="Meal"
          track="line"
          options={meals.map((name) => ({ value: name, label: name }))}
          value={meal ?? ''}
          onChange={onMeal}
        />
      )}
      <div ref={box} className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="press bg-tile flex h-10 items-center gap-1.5 rounded-full px-3.5"
        >
          <SlidersHorizontal size={16} aria-hidden />
          Filters
          {count > 0 && (
            <span
              key={count}
              className="bg-accent animate-bump rounded-full px-1.75 text-xs font-semibold text-white"
            >
              {count}
            </span>
          )}
        </button>
        {open && (
          <div className="bg-tile animate-pop-in absolute top-full left-0 z-30 mt-2 w-[min(360px,calc(100vw-48px))] origin-top-left rounded-3xl p-5 shadow-xl">
            <FilterPanel filters={filters} sort={sort} onFilters={onFilters} onSort={onSort} />
          </div>
        )}
      </div>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.clear}
          className="press bg-accent-soft text-accent-text animate-pop-in flex h-10 items-center gap-1 rounded-full px-3.5 font-semibold"
        >
          {chip.label}
          <X size={14} aria-label="Remove" />
        </button>
      ))}
      {sort.by !== 'menu' && (
        <button
          type="button"
          onClick={() => onSort(DEFAULT_MENU_SORT)}
          className="press bg-tile text-accent-text animate-pop-in flex h-10 items-center gap-1.5 rounded-full px-3.5 font-semibold"
        >
          <ArrowDownUp size={15} aria-hidden />
          {sortLabel}
          <X size={14} aria-label="Remove" />
        </button>
      )}
    </div>
  );
}
