import { describe, expect, it } from 'vitest';
import { menuDays, menuStripDays, prefetchOrder } from './menuDays';

describe('menuDays', () => {
  it('lists two days back through three days ahead', () => {
    expect(menuDays('2026-12-01')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
  });

  it('crosses month and year ends', () => {
    expect(menuDays('2026-12-31').slice(3)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03']);
  });
});

describe('prefetchOrder', () => {
  const days = menuDays('2026-12-01');

  it('starts with the nearest days, later day first', () => {
    expect(prefetchOrder(days, '2026-12-01')).toEqual([
      '2026-12-02',
      '2026-11-30',
      '2026-12-03',
      '2026-11-29',
      '2026-12-04',
    ]);
  });

  it('skips the current day when it is outside the strip', () => {
    expect(prefetchOrder(days, '2026-11-01')).toEqual(days);
  });
});

describe('menuStripDays', () => {
  const today = '2026-12-01';
  const calendar = [
    { date: '2026-09-01', version: 'a', locations: ['j2'] },
    { date: '2026-11-30', version: 'b', locations: ['j2', 'kins'] },
    { date: '2026-12-01', version: 'c', locations: ['j2', 'kins'] },
    { date: '2026-12-02', version: 'd', locations: ['kins'] },
    { date: '2026-12-10', version: 'e', locations: ['j2'] },
  ];
  const base = { today, selectedDate: today, calendar, locationId: 'j2', daysBack: 14 };

  it('shows the usual six days before the day list arrives', () => {
    expect(menuStripDays({ ...base, calendar: null })).toEqual({
      dates: menuDays(today),
      muted: new Set(),
      hasEarlier: false,
    });
  });

  it('runs to the last day with a menu and back as far as asked', () => {
    const strip = menuStripDays(base);
    expect(strip.dates[0]).toBe('2026-11-17');
    expect(strip.dates.at(-1)).toBe('2026-12-10');
    expect(strip.dates).toHaveLength(24);
    expect(strip.hasEarlier).toBe(true);
  });

  it('stops at the first day with a menu', () => {
    const strip = menuStripDays({ ...base, daysBack: 200 });
    expect(strip.dates[0]).toBe('2026-09-01');
    expect(strip.hasEarlier).toBe(false);
  });

  it('dims days without a menu at this place', () => {
    const { muted } = menuStripDays(base);
    expect(muted.has('2026-12-01')).toBe(false);
    expect(muted.has('2026-12-02')).toBe(true);
    expect(muted.has('2026-12-05')).toBe(true);
    expect(muted.has('2026-12-10')).toBe(false);
  });

  it('keeps the usual six days and the picked day even without menus', () => {
    const strip = menuStripDays({
      ...base,
      selectedDate: '2026-12-20',
      calendar: [{ date: '2026-12-01', version: 'c', locations: ['j2'] }],
    });
    expect(strip.dates[0]).toBe('2026-11-29');
    expect(strip.dates.at(-1)).toBe('2026-12-20');
  });
});
