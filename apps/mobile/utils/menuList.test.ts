import { describe, expect, it } from 'vitest';

import {
  FIRST_PAINT_ROWS,
  menuDayStatus,
  menuEmptyState,
  menuRowKey,
  rowsToShow,
} from './menuList';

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
    expect(menuEmptyState({ ...base, hidingAllergies: true })).toMatchObject({
      subtitle: 'Every dish here is on your allergy list.',
    });
  });

  it('says when no menu was posted for the day, unless a sync may bring one', () => {
    expect(menuEmptyState({ ...base, menu: 'none' })).toMatchObject({
      title: 'No menu for this day',
    });
    expect(menuEmptyState({ ...base, menu: 'none', syncing: true })).toEqual({ kind: 'syncing' });
  });
});

describe('rowsToShow', () => {
  const rows = Array.from({ length: 30 }, (_, index) => `new ${index}`);
  const before = Array.from({ length: 40 }, (_, index) => `old ${index}`);

  it('draws the first rows of a new day and keeps the rows below for one frame', () => {
    const shown = rowsToShow(rows, { key: 'Lunch|2026-12-01', rows: before }, 'Lunch|2026-12-02');
    expect(shown).toHaveLength(30);
    expect(shown.slice(0, FIRST_PAINT_ROWS)).toEqual(rows.slice(0, FIRST_PAINT_ROWS));
    expect(shown[FIRST_PAINT_ROWS]).toBe(`old ${FIRST_PAINT_ROWS}`);
  });

  it('never shows more rows than the new day has', () => {
    const shown = rowsToShow(rows.slice(0, 20), { key: 'a', rows: before }, 'b');
    expect(shown).toHaveLength(20);
  });

  it('shows short days and drawn days whole', () => {
    expect(rowsToShow(rows.slice(0, 5), { key: 'a', rows: before }, 'b')).toEqual(rows.slice(0, 5));
    expect(rowsToShow(rows, { key: 'b', rows: before }, 'b')).toBe(rows);
  });
});

describe('menuRowKey', () => {
  it('keys menu rows by position so a new day reuses the rows on screen', () => {
    expect(menuRowKey({ type: 'food_item', id: 'Entrees-Pasta-0' }, 3)).toBe('row-3');
    expect(menuRowKey({ type: 'category_header', id: 'Entrees' }, 3)).toBe('row-3');
    expect(menuRowKey({ type: 'skeleton_item', id: 'skeleton-item-0-1-middle' }, 3)).toBe(
      'skeleton-item-0-1-middle',
    );
  });
});

describe('menuDayStatus', () => {
  const day = {
    forced: false,
    download: 'ready' as const,
    targetDate: '2026-10-16',
    namesDate: '2026-10-16',
    defaultMenu: 'Breakfast',
    menuFor: { date: '2026-10-16', menu: 'Breakfast' },
    failed: false,
  };

  it('is ready only when the shown menu belongs to the picked day and meal', () => {
    expect(menuDayStatus(day)).toBe('ready');
  });

  it('keeps loading while another day is still on screen', () => {
    expect(menuDayStatus({ ...day, namesDate: '2026-12-01' })).toBe('loading');
    expect(menuDayStatus({ ...day, menuFor: { date: '2026-12-01', menu: 'Breakfast' } })).toBe(
      'loading',
    );
    expect(menuDayStatus({ ...day, menuFor: null })).toBe('loading');
  });

  it('keeps loading while another meal is still on screen', () => {
    expect(menuDayStatus({ ...day, menuFor: { date: '2026-10-16', menu: 'Lunch' } })).toBe(
      'loading',
    );
  });

  it('loads while the day downloads and says offline when it fails', () => {
    expect(menuDayStatus({ ...day, download: 'downloading' })).toBe('loading');
    expect(menuDayStatus({ ...day, download: 'failed' })).toBe('offline');
  });

  it('says there is no menu only once that day has been read', () => {
    expect(menuDayStatus({ ...day, defaultMenu: null })).toBe('none');
    expect(menuDayStatus({ ...day, defaultMenu: null, namesDate: '2026-12-01' })).toBe('loading');
  });

  it('shows errors and forced skeletons', () => {
    expect(menuDayStatus({ ...day, failed: true })).toBe('error');
    expect(menuDayStatus({ ...day, forced: true })).toBe('loading');
  });
});

describe('a day the day list says has no menu', () => {
  it('says so at once, even while menus refresh', () => {
    expect(menuEmptyState({ ...base, menu: 'no-menu', syncing: true })).toEqual({
      kind: 'message',
      title: 'No menu for this day',
      subtitle: "UT hasn't posted a menu here for this day.",
    });
  });

  it('never loads', () => {
    expect(
      menuDayStatus({
        forced: false,
        download: 'no-menu',
        targetDate: '2026-11-20',
        namesDate: '2026-12-01',
        defaultMenu: 'Breakfast',
        menuFor: { date: '2026-12-01', menu: 'Breakfast' },
        failed: false,
      }),
    ).toBe('no-menu');
  });
});
