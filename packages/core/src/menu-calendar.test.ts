import { describe, expect, it } from 'vitest';
import {
  type LoadedMenuDays,
  loadedMenuDaysInCache,
  loadedMenuDaysToKeep,
  type MenuCalendarDay,
  menuDaySource,
  parseMenuCalendar,
} from './menu-calendar.ts';

const calendar: MenuCalendarDay[] = [
  { date: '2026-09-10', version: 'v1', locations: ['j2', 'kins'] },
  { date: '2026-12-01', version: 'v2', locations: ['j2', 'kins'] },
  { date: '2026-12-10', version: 'v3', locations: ['j2'] },
];

describe('parseMenuCalendar', () => {
  it('keeps well formed days in date order', () => {
    expect(
      parseMenuCalendar([
        { date: '2026-12-10', version: 'b', locations: ['j2'] },
        { date: '2026-12-01', version: 'a', locations: null },
        { date: 'soon', version: 'c', locations: [] },
        { date: '2026-12-02', locations: [] },
      ]),
    ).toEqual([
      { date: '2026-12-01', version: 'a', locations: [] },
      { date: '2026-12-10', version: 'b', locations: ['j2'] },
    ]);
  });

  it('rejects anything that is not a list', () => {
    expect(() => parseMenuCalendar({ error: 'nope' })).toThrow();
  });
});

describe('menuDaySource', () => {
  const base = { locationId: 'j2', synced: { '2026-12-01': 'x' }, calendar, loaded: {} };

  it('reads synced days from the cache', () => {
    expect(menuDaySource({ ...base, date: '2026-12-01' })).toEqual({ kind: 'cache' });
  });

  it('downloads a day outside the synced days', () => {
    expect(menuDaySource({ ...base, date: '2026-09-10' })).toEqual({
      kind: 'download',
      version: 'v1',
    });
  });

  it('reads a downloaded day from the cache until its menu changes', () => {
    const loaded: LoadedMenuDays = { '2026-09-10': { version: 'v1', at: 1 } };
    expect(menuDaySource({ ...base, date: '2026-09-10', loaded })).toEqual({ kind: 'cache' });
    expect(
      menuDaySource({
        ...base,
        date: '2026-09-10',
        loaded: { '2026-09-10': { version: 'v0', at: 1 } },
      }),
    ).toEqual({ kind: 'download', version: 'v1' });
  });

  it('knows this place has no menu that day without reading anything', () => {
    expect(menuDaySource({ ...base, locationId: 'kins', date: '2026-12-10' })).toEqual({
      kind: 'none',
    });
  });

  it('knows a day no place has a menu has none', () => {
    expect(menuDaySource({ ...base, date: '2026-10-01' })).toEqual({ kind: 'none' });
  });

  it('trusts a synced day the day list does not have yet', () => {
    expect(menuDaySource({ ...base, calendar: [], date: '2026-12-01' })).toEqual({
      kind: 'cache',
    });
  });

  it('downloads a day again when its menus are missing from the cache', () => {
    const loaded: LoadedMenuDays = { '2026-09-10': { version: 'v1', at: 1 } };
    expect(menuDaySource({ ...base, date: '2026-09-10', loaded, cached: false })).toEqual({
      kind: 'download',
      version: 'v1',
    });
    expect(menuDaySource({ ...base, date: '2026-12-01', cached: false })).toEqual({
      kind: 'download',
      version: 'v2',
    });
  });

  it('waits for the cache check before reading a day', () => {
    expect(menuDaySource({ ...base, date: '2026-12-01', cached: null })).toEqual({
      kind: 'checking',
    });
  });

  it('uses the cache before the day list arrives', () => {
    expect(menuDaySource({ ...base, calendar: null, date: '2026-09-10' })).toEqual({
      kind: 'cache',
    });
  });
});

describe('loadedMenuDaysToKeep', () => {
  const loaded: LoadedMenuDays = {
    '2026-09-10': { version: 'v1', at: 3 },
    '2026-12-10': { version: 'v3', at: 1 },
    '2026-08-01': { version: 'gone', at: 5 },
  };

  it('keeps the most recently opened days the server still has', () => {
    expect(loadedMenuDaysToKeep(loaded, calendar, 1)).toEqual(['2026-09-10']);
    expect(loadedMenuDaysToKeep(loaded, calendar)).toEqual(['2026-09-10', '2026-12-10']);
  });

  it('keeps every opened day while the day list is unknown', () => {
    expect(loadedMenuDaysToKeep(loaded, null)).toEqual(['2026-08-01', '2026-09-10', '2026-12-10']);
  });
});

describe('loadedMenuDaysInCache', () => {
  it('forgets an opened day whose menus are no longer in the cache', () => {
    expect(
      loadedMenuDaysInCache(['2026-11-28', '2026-11-29'], ['2026-11-29', '2026-12-02']),
    ).toEqual(['2026-11-29']);
  });
});
