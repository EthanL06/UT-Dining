'use client';

import type { FoodNutrition } from '@ut-dining/core';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

const FAVORITES_KEY = 'ut-dining:favorites';
const MEAL_PLAN_KEY = 'ut-dining:meal-plan';

export type MealPlanEntry = {
  id: string;
  date: string;
  placeId: string;
  meal: string;
  name: string;
  nutrition: FoodNutrition | null;
};

const listeners = new Set<() => void>();
const snapshots = new Map<string, { raw: string | null; value: unknown[] }>();
const EMPTY: unknown[] = [];

function read(key: string): unknown[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const cached = snapshots.get(key);
  if (cached && cached.raw === raw) return cached.value;
  let value: unknown[] = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    value = Array.isArray(parsed) ? parsed : EMPTY;
  } catch {
    value = EMPTY;
  }
  snapshots.set(key, { raw, value });
  return value;
}

function write(key: string, value: unknown[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    snapshots.set(key, { raw: null, value });
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = () => listener();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function useStored(key: string): unknown[] {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => EMPTY,
  );
}

const isMealPlanEntry = (value: unknown): value is MealPlanEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.date === 'string' &&
    typeof entry.placeId === 'string' &&
    typeof entry.meal === 'string' &&
    typeof entry.name === 'string'
  );
};

export function useFavorites() {
  const stored = useStored(FAVORITES_KEY);
  const names = useMemo(
    () => new Set(stored.filter((name): name is string => typeof name === 'string')),
    [stored],
  );
  const toggle = useCallback((name: string) => {
    const current = read(FAVORITES_KEY).filter((entry) => typeof entry === 'string');
    write(
      FAVORITES_KEY,
      current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name],
    );
  }, []);
  return { names, toggle };
}

export function useMealPlan(date: string | null) {
  const stored = useStored(MEAL_PLAN_KEY);
  const entries = useMemo(
    () => stored.filter(isMealPlanEntry).filter((entry) => entry.date === date),
    [stored, date],
  );
  const ids = useMemo(() => new Set(entries.map((entry) => entry.id)), [entries]);
  const toggle = useCallback((entry: MealPlanEntry) => {
    const current = read(MEAL_PLAN_KEY).filter(isMealPlanEntry);
    const exists = current.some((item) => item.id === entry.id && item.date === entry.date);
    write(
      MEAL_PLAN_KEY,
      exists
        ? current.filter((item) => !(item.id === entry.id && item.date === entry.date))
        : [...current, entry],
    );
  }, []);
  return { entries, ids, toggle };
}
