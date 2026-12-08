import { describe, expect, it } from 'vitest';
import { mealPlanCountForYear, showYearEntry, yearStoryView } from './yearInFoodView';

describe('yearStoryView', () => {
  it('shows the skeleton until the switch, fonts and your numbers are all in', () => {
    const ready = { status: 'ready' as const, you: null };
    expect(yearStoryView({ feature: 'loading', fonts: 'ready', you: ready }).kind).toBe('loading');
    expect(yearStoryView({ feature: 'on', fonts: 'loading', you: ready }).kind).toBe('loading');
    expect(yearStoryView({ feature: 'on', fonts: 'ready', you: { status: 'loading' } }).kind).toBe(
      'loading',
    );
  });

  it('stays closed when the switch is off, even while loading', () => {
    expect(yearStoryView({ feature: 'off', fonts: 'loading', you: { status: 'loading' } })).toEqual(
      { kind: 'off' },
    );
  });

  it('leaves out Your Year for people with no favorites or meal plan', () => {
    const view = yearStoryView({
      feature: 'on',
      fonts: 'ready',
      you: { status: 'ready', you: null },
    });
    expect(view.kind === 'ready' && view.cards.map((card) => card.id)).not.toContain('your-year');
    const withYou = yearStoryView({
      feature: 'on',
      fonts: 'ready',
      you: { status: 'ready', you: { big: '3', label: 'dishes in your meal plan', rows: [] } },
    });
    expect(withYou.kind === 'ready' && withYou.cards.map((card) => card.id)).toContain('your-year');
  });
});

describe('showYearEntry', () => {
  it('shows the Home card only once the switch is on', () => {
    expect(showYearEntry('loading')).toBe(false);
    expect(showYearEntry('off')).toBe(false);
    expect(showYearEntry('on')).toBe(true);
  });
});

describe('mealPlanCountForYear', () => {
  it('counts the dishes planned for days in that year', () => {
    expect(
      mealPlanCountForYear({ '2025-12-31': [1], '2026-03-02': [1, 2], '2026-12-08': [3] }, 2026),
    ).toBe(3);
  });
});
