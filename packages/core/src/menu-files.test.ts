import { describe, expect, it } from 'vitest';
import { menuCalendarFilePath, menuDayFilePath, menuFileUrl, planMenuFiles } from './menu-files.ts';

const day = (date: string, version: string) => ({ date, version, locations: ['j2'] });

describe('menu file paths', () => {
  it('builds the calendar and day paths', () => {
    expect(menuCalendarFilePath()).toBe('/api/menus/v1/calendar.json');
    expect(menuDayFilePath('2026-12-05')).toBe('/api/menus/v1/days/2026-12-05.json');
  });

  it('joins a site URL with or without a trailing slash', () => {
    expect(menuFileUrl('https://utdining.app/', menuCalendarFilePath())).toBe(
      'https://utdining.app/api/menus/v1/calendar.json',
    );
    expect(menuFileUrl('https://utdining.app', menuDayFilePath('2026-12-05'))).toBe(
      'https://utdining.app/api/menus/v1/days/2026-12-05.json',
    );
  });
});

describe('planMenuFiles', () => {
  it('fetches every day when the live site has no files yet', () => {
    expect(
      planMenuFiles({ fresh: [day('2026-12-05', 'a'), day('2026-12-06', 'b')], live: null }),
    ).toEqual({
      reuse: [],
      fetch: ['2026-12-05', '2026-12-06'],
    });
  });

  it('reuses days whose version did not change and fetches the rest', () => {
    expect(
      planMenuFiles({
        fresh: [day('2026-12-04', 'a'), day('2026-12-05', 'b2'), day('2026-12-06', 'c')],
        live: [day('2026-12-03', 'z'), day('2026-12-04', 'a'), day('2026-12-05', 'b1')],
      }),
    ).toEqual({ reuse: ['2026-12-04'], fetch: ['2026-12-05', '2026-12-06'] });
  });
});
