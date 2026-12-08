import { storyCards, type YearCard, type YourYear } from '@ut-dining/core/year-in-food';

export type SwitchState = 'loading' | 'on' | 'off';

export type YourYearState = { status: 'loading' } | { status: 'ready'; you: YourYear | null };

export type YearStoryView =
  | { kind: 'loading' }
  | { kind: 'off' }
  | { kind: 'ready'; cards: YearCard[] };

export const yearStoryView = ({
  feature,
  fonts,
  you,
}: {
  feature: SwitchState;
  fonts: 'loading' | 'ready';
  you: YourYearState;
}): YearStoryView => {
  if (feature === 'off') return { kind: 'off' };
  if (feature === 'loading' || fonts === 'loading' || you.status === 'loading') {
    return { kind: 'loading' };
  }
  return { kind: 'ready', cards: storyCards(you.you) };
};

export const showYearEntry = (feature: SwitchState) => feature === 'on';

export const mealPlanCountForYear = (plans: Record<string, unknown[]>, year: number) =>
  Object.entries(plans)
    .filter(([date]) => date.startsWith(`${year}-`))
    .reduce((total, [, items]) => total + items.length, 0);
