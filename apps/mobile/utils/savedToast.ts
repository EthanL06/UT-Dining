import { formatDateForDisplay } from './date';

export type SavedToast =
  | { kind: 'favorites'; added: number }
  | { kind: 'mealPlan'; added: number; date: string };

const amount = (added: number) => (added === 1 ? '' : ` ${added}`);

const planDay = (date: string, today: string) => {
  const label = formatDateForDisplay(date, today);
  return label === 'Today' ? '' : ` for ${label}`;
};

export const parseSavedToastPreview = (
  value: string | undefined,
  date: string,
): SavedToast | null => {
  const [kind, count] = (value ?? '').split('-');
  const added = Number(count ?? '1');
  if (!Number.isInteger(added) || added < 0) return null;
  if (kind === 'favorites') return { kind: 'favorites', added };
  if (kind === 'mealPlan') return { kind: 'mealPlan', added, date };
  return null;
};

export const savedToastTitle = (toast: SavedToast, today: string): string => {
  switch (toast.kind) {
    case 'favorites':
      return toast.added === 0
        ? 'Already in Favorites'
        : `Added${amount(toast.added)} to Favorites`;
    case 'mealPlan': {
      const day = planDay(toast.date, today);
      return toast.added === 0
        ? `Already in Meal Plan${day}`
        : `Added${amount(toast.added)} to Meal Plan${day}`;
    }
  }
};
