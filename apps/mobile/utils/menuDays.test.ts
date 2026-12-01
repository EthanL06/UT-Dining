import { describe, expect, it } from 'vitest';
import { menuDays, prefetchOrder } from './menuDays';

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
