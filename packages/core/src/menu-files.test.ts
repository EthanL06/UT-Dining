import { describe, expect, it } from 'vitest';
import { menuCalendarFilePath, menuDayFilePath, menuFileUrl } from './menu-files.ts';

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
