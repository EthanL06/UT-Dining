import { describe, expect, it } from 'vitest';

import { FIRST_PAINT_ROWS, menuEmptyState, rowsToShow } from './menuList';

const base = { menu: 'ready' as const, syncing: false, searching: false, filtering: false };

describe('menuEmptyState', () => {
  it('shows skeleton rows while the menu loads and while it syncs', () => {
    expect(menuEmptyState({ ...base, menu: 'loading', syncing: true })).toEqual({
      kind: 'skeleton',
    });
    expect(menuEmptyState({ ...base, syncing: true })).toEqual({ kind: 'syncing' });
  });

  it('explains an error before an empty result', () => {
    expect(menuEmptyState({ ...base, menu: 'error', searching: true })).toMatchObject({
      title: 'Error Loading Menu',
    });
  });

  it('asks for a connection when an older or later day could not download', () => {
    expect(menuEmptyState({ ...base, menu: 'offline', syncing: true })).toMatchObject({
      title: "This day's menu didn't load",
    });
  });

  it('points at the search, then the filters', () => {
    expect(menuEmptyState({ ...base, searching: true, filtering: true })).toMatchObject({
      subtitle: 'Try a different search term.',
    });
    expect(menuEmptyState({ ...base, filtering: true })).toMatchObject({
      subtitle: 'Try adjusting your filters.',
    });
    expect(menuEmptyState(base)).toMatchObject({ subtitle: 'Please try again later.' });
  });

  it('says when no menu was posted for the day, unless a sync may bring one', () => {
    expect(menuEmptyState({ ...base, menu: 'none' })).toMatchObject({
      title: 'No menu for this day',
    });
    expect(menuEmptyState({ ...base, menu: 'none', syncing: true })).toEqual({ kind: 'syncing' });
  });
});

describe('rowsToShow', () => {
  const rows = Array.from({ length: 30 }, (_, index) => index);

  it('shows only the first rows while a new day or menu is drawn', () => {
    expect(rowsToShow(rows, 'Lunch|2026-12-01', 'Lunch|2026-12-02')).toEqual(
      rows.slice(0, FIRST_PAINT_ROWS),
    );
  });

  it('shows every row once that day is drawn', () => {
    expect(rowsToShow(rows, 'Lunch|2026-12-02', 'Lunch|2026-12-02')).toBe(rows);
  });
});
