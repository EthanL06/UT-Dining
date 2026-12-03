'use client';

import { nutrientAmount } from '@ut-dining/core';
import { X } from 'lucide-react';
import type { Place } from '@/lib/menus';
import type { MealPlanEntry } from './useSaved';

type Props = {
  entries: MealPlanEntry[];
  dayText: string;
  places: Place[];
  onRemove: (entry: MealPlanEntry) => void;
};

const total = (
  entries: MealPlanEntry[],
  key: 'calories' | 'protein' | 'total_carbohydrates' | 'total_fat',
) =>
  Math.round(
    entries.reduce((sum, entry) => sum + (nutrientAmount(entry.nutrition?.[key]) ?? 0), 0),
  );

export function MealPlanPanel({ entries, dayText, places, onRemove }: Props) {
  const names = new Map(places.map((place) => [place.id, place.shortName]));
  return (
    <div className="animate-rise flex flex-col gap-3.5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-[-0.01em]">Meal Plan</h2>
        <p className="text-muted mt-1 text-[13px]">{dayText}</p>
      </div>
      <div className="bg-bg overflow-hidden rounded-[18px] px-4 py-3.5">
        <div className="text-muted text-xs">Calories</div>
        <div
          key={total(entries, 'calories')}
          className="animate-roll text-[40px] leading-none font-extrabold tabular-nums"
        >
          {total(entries, 'calories')}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['Protein', 'protein'],
            ['Carbs', 'total_carbohydrates'],
            ['Fat', 'total_fat'],
          ] as const
        ).map(([label, key]) => (
          <div key={key} className="bg-bg overflow-hidden rounded-[14px] px-3 py-2.5">
            <div className="text-muted text-xs">{label}</div>
            <div key={total(entries, key)} className="animate-roll text-xl font-bold tabular-nums">
              {total(entries, key)}g
            </div>
          </div>
        ))}
      </div>
      {entries.length === 0 ? (
        <p className="text-muted text-sm leading-relaxed">
          Open any food and press Add to Meal Plan to add up your day.
        </p>
      ) : (
        <ul className="flex flex-col">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="border-line/70 animate-rise flex items-center gap-2 border-b py-2.5 last:border-b-0"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{entry.name}</span>
                <span className="text-muted text-xs">
                  {names.get(entry.placeId) ?? ''} · {entry.meal} ·{' '}
                  {entry.nutrition?.calories ?? '–'} kcal
                </span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${entry.name}`}
                onClick={() => onRemove(entry)}
                className="press text-muted hover:text-ink"
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
