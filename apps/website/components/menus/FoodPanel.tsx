'use client';

import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  DIET_KEYS,
  DIET_LABELS,
  type MenuFood,
  nutrientAmount,
} from '@ut-dining/core';
import { Check, Flame, Heart, Plus, X } from 'lucide-react';
import { FoodBadges } from './FoodBadges';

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
  return (
    <div className="animate-rise flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl leading-tight font-extrabold tracking-[-0.01em]">{food.name}</h2>
          <p className="text-muted mt-1 text-[13px]">{where}</p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="press bg-bg flex size-8 shrink-0 items-center justify-center rounded-full"
        >
          <X size={16} aria-hidden />
        </button>
      </div>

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
              <dt className={'sub' in fact ? 'text-muted pl-3.5' : 'font-medium'}>{fact.label}</dt>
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

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={favorite}
          onClick={onFavorite}
          className="press bg-bg flex h-11.5 items-center justify-center gap-1.5 rounded-full font-semibold"
        >
          <Heart
            key={String(favorite)}
            size={16}
            className={favorite ? 'fill-accent text-accent animate-heart-pop' : 'text-accent'}
            aria-hidden
          />
          {favorite ? 'Favorited' : 'Favorite'}
        </button>
        <button
          type="button"
          aria-pressed={inMealPlan}
          onClick={onMealPlan}
          className="press bg-accent-soft text-accent-text aria-pressed:bg-accent flex h-11.5 items-center justify-center gap-1.5 rounded-full font-semibold aria-pressed:text-white"
        >
          {inMealPlan ? (
            <Check key="added" size={16} strokeWidth={2.5} className="animate-pop-in" aria-hidden />
          ) : (
            <Plus key="add" size={16} strokeWidth={2.5} aria-hidden />
          )}
          {inMealPlan ? 'In Meal Plan' : 'Add to Meal Plan'}
        </button>
      </div>
    </div>
  );
}
