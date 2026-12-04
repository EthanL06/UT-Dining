'use client';

import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  DIET_KEYS,
  DIET_LABELS,
  type MenuFood,
  nutrientAmount,
} from '@ut-dining/core';
import { Flame, Heart, X } from 'lucide-react';
import { useState } from 'react';
import { FoodBadges } from './FoodBadges';
import { MealPlanIcon } from './MealPlanIcon';

const FACTS = [
  { key: 'total_fat', label: 'Total Fat', daily: 78 },
  { key: 'saturated_fat', label: 'Saturated Fat', daily: 20, sub: true },
  { key: 'trans_fat', label: 'Trans Fat', sub: true },
  { key: 'cholesterol', label: 'Cholesterol', daily: 300 },
  { key: 'sodium', label: 'Sodium', daily: 2300 },
  { key: 'total_carbohydrates', label: 'Total Carbohydrates', daily: 275 },
  { key: 'dietary_fiber', label: 'Dietary Fiber', daily: 28, sub: true },
  { key: 'total_sugars', label: 'Total Sugars', sub: true },
  { key: 'protein', label: 'Protein', daily: 50 },
  { key: 'vitamin_d', label: 'Vitamin D', daily: 20 },
  { key: 'calcium', label: 'Calcium', daily: 1300 },
  { key: 'iron', label: 'Iron', daily: 18 },
  { key: 'potassium', label: 'Potassium', daily: 4700 },
] as const;

const percent = (value: string | null | undefined, daily: number | undefined) => {
  const amount = nutrientAmount(value);
  if (amount === null || daily === undefined) return '';
  return `${Math.round((amount / daily) * 100)}%`;
};

type Props = {
  food: MenuFood;
  where: string;
  favorite: boolean;
  inMealPlan: boolean;
  onFavorite: () => void;
  onMealPlan: () => void;
  onClose: () => void;
};

export function FoodPanel({
  food,
  where,
  favorite,
  inMealPlan,
  onFavorite,
  onMealPlan,
  onClose,
}: Props) {
  const n = food.nutrition;
  const flags = food.flags;
  const contains = flags ? ALLERGEN_KEYS.filter((key) => flags[key]) : [];
  const diets = flags ? DIET_KEYS.filter((key) => flags[key]) : [];
  const [scrolled, setScrolled] = useState(false);
  const favoriteLabel = favorite ? 'Remove from Favorites' : 'Add to Favorites';
  const mealPlanLabel = inMealPlan ? 'Remove from Meal Plan' : 'Add to Meal Plan';
  return (
    <div className="animate-rise flex min-h-0 flex-1 flex-col">
      <div
        className={`flex items-start justify-between gap-2.5 border-b px-5.5 pt-5.5 pb-3.5 transition-colors ${scrolled ? 'border-line' : 'border-transparent'}`}
      >
        <div className="min-w-0">
          <h2 className="text-2xl leading-tight font-extrabold tracking-[-0.01em]">{food.name}</h2>
          <p className="text-muted mt-1 text-[13px]">{where}</p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            aria-label={favoriteLabel}
            title={favoriteLabel}
            aria-pressed={favorite}
            onClick={onFavorite}
            className="press bg-bg flex size-10 items-center justify-center rounded-full"
          >
            <Heart
              key={String(favorite)}
              size={18}
              className={favorite ? 'fill-accent text-accent animate-heart-pop' : 'text-ink'}
              aria-hidden
            />
          </button>
          <button
            type="button"
            aria-label={mealPlanLabel}
            title={mealPlanLabel}
            aria-pressed={inMealPlan}
            onClick={onMealPlan}
            className="press bg-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-text flex size-10 items-center justify-center rounded-full text-white"
          >
            <MealPlanIcon
              key={String(inMealPlan)}
              size={18}
              filled={inMealPlan}
              className={inMealPlan ? 'animate-pop-in' : undefined}
            />
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="press bg-bg flex size-10 items-center justify-center rounded-full"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>

      <div
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
        className="flex min-h-0 flex-col gap-3.5 overflow-y-auto overscroll-contain px-5.5 pb-5.5"
      >
        {n ? (
          <>
            <div className="bg-bg flex items-center justify-between rounded-[18px] px-4 py-3.5">
              <div>
                <div className="text-muted text-xs">
                  Calories{n.serving_size ? ` · ${n.serving_size}` : ''}
                </div>
                <div className="text-[40px] leading-none font-extrabold">{n.calories ?? '–'}</div>
              </div>
              <Flame size={26} className="fill-accent text-accent" aria-hidden />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['Protein', n.protein],
                  ['Carbs', n.total_carbohydrates],
                  ['Fat', n.total_fat],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="bg-bg rounded-[14px] px-3 py-2.5">
                  <div className="text-muted text-xs">{label}</div>
                  <div className="text-xl font-bold">{value ?? '–'}</div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="bg-bg text-muted rounded-[18px] px-4 py-3.5 text-sm">
            UT didn't post a nutrition label for this food.
          </p>
        )}

        {(diets.length > 0 || contains.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <FoodBadges flags={flags} pop />
            <span className="text-muted">
              {[
                ...diets.map((key) => DIET_LABELS[key]),
                ...(contains.length > 0
                  ? [
                      `Contains ${contains.map((key) => ALLERGEN_LABELS[key].toLowerCase()).join(', ')}`,
                    ]
                  : []),
              ].join(' · ')}
            </span>
          </div>
        )}

        {n && (
          <dl className="flex flex-col">
            {FACTS.filter((fact) => n[fact.key]).map((fact) => (
              <div
                key={fact.key}
                className="border-line/70 flex justify-between border-b py-2 text-sm last:border-b-0"
              >
                <dt className={'sub' in fact ? 'text-muted pl-3.5' : 'font-medium'}>
                  {fact.label}
                </dt>
                <dd className="flex gap-3">
                  <span className="text-muted">{n[fact.key]}</span>
                  <span className="w-9 text-right font-semibold">
                    {percent(n[fact.key], 'daily' in fact ? fact.daily : undefined)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        )}

        {n?.ingredients && (
          <details className="text-muted text-[13px]">
            <summary className="text-ink cursor-pointer font-semibold">Ingredients</summary>
            <p className="mt-2 leading-relaxed">{n.ingredients}</p>
          </details>
        )}
      </div>
    </div>
  );
}
