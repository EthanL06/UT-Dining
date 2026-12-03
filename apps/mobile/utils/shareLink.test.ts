import { describe, expect, it } from 'vitest';
import {
  nextShareStep,
  resolveShareLink,
  shareRedirectPath,
  shareTargetFromParam,
} from './shareLink';

const locations = [
  { name: 'J2 Dining', hasMenus: true },
  { name: 'Gong Cha', hasMenus: false },
];
const dish = {
  kind: 'dish' as const,
  location: 'j2-dining',
  date: '2026-12-02',
  meal: 'lunch',
  dish: 'mediterranean-chicken',
};

describe('resolveShareLink', () => {
  it('waits until the places have loaded', () => {
    expect(resolveShareLink(dish, { locations: [] })).toEqual({ status: 'loading' });
  });

  it('opens a dish on its menu', () => {
    expect(nextShareStep(dish, { locations })).toBe('menus');
    expect(nextShareStep(dish, { locations, menuNames: ['Lunch'] })).toBe('dishes');
    const data = {
      locations,
      menuNames: ['Breakfast', 'Lunch'],
      categories: [
        { title: 'Grill', foods: ['Burger'] },
        { title: 'Action Station', foods: ['Mediterranean Chicken'] },
      ],
    };
    expect(nextShareStep(dish, data)).toBe('done');
    expect(resolveShareLink(dish, data)).toEqual({
      status: 'ready',
      base: {
        pathname: '/location/[location]',
        params: { location: 'J2 Dining', date: '2026-12-02', menu: 'Lunch' },
      },
      dish: {
        food: 'Mediterranean Chicken',
        menu: 'Lunch',
        category: 'Action Station',
        location: 'J2 Dining',
        date: '2026-12-02',
      },
    });
  });

  it('falls back to the menu when the dish is gone', () => {
    const result = resolveShareLink(dish, {
      locations,
      menuNames: ['Lunch'],
      categories: [{ title: 'Grill', foods: ['Burger'] }],
    });
    expect(result.status).toBe('missing');
    expect(result.status === 'missing' && result.base?.params).toEqual({
      location: 'J2 Dining',
      date: '2026-12-02',
      menu: 'Lunch',
    });
  });

  it('falls back to the place when the menu is not posted', () => {
    const menu = {
      kind: 'menu' as const,
      location: 'j2-dining',
      date: '2026-12-20',
      meal: 'dinner',
    };
    const result = resolveShareLink(menu, { locations, menuNames: [] });
    expect(result).toEqual({
      status: 'missing',
      message: "UT hasn't posted that menu here.",
      base: { pathname: '/location/[location]', params: { location: 'J2 Dining' } },
    });
  });

  it('opens places without menus on their own page', () => {
    const place = { kind: 'place' as const, location: 'gong-cha' };
    expect(nextShareStep(place, { locations })).toBe('done');
    expect(resolveShareLink(place, { locations })).toEqual({
      status: 'ready',
      base: { pathname: '/location_generic/[location]', params: { location: 'Gong Cha' } },
      dish: null,
    });
  });

  it('says so when the place is unknown', () => {
    const place = { kind: 'place' as const, location: 'nowhere' };
    expect(resolveShareLink(place, { locations }).status).toBe('missing');
  });
});

describe('shareRedirectPath', () => {
  it('opens website links in the app', () => {
    expect(shareRedirectPath('https://utdining.app/menu/j2-dining/2026-12-02/lunch/')).toBe(
      '/shared?path=%2Fmenu%2Fj2-dining%2F2026-12-02%2Flunch%2F',
    );
    expect(shareRedirectPath('https://www.utdining.app/place/gong-cha/?ref=x')).toBe(
      '/shared?path=%2Fplace%2Fgong-cha%2F',
    );
    expect(shareRedirectPath('/place/gong-cha')).toBe('/shared?path=%2Fplace%2Fgong-cha');
  });

  it('leaves every other link alone', () => {
    expect(shareRedirectPath('ut-dining://e2e-setup?theme=dark')).toBeNull();
    expect(shareRedirectPath('ut-dining-dev://preview/240')).toBeNull();
    expect(shareRedirectPath('https://utdining.app/privacy-policy/')).toBeNull();
    expect(shareRedirectPath('https://utdining.app.evil.com/place/gong-cha/')).toBeNull();
    expect(shareRedirectPath('/dish/Mediterranean Chicken')).toBeNull();
    expect(shareRedirectPath('/place/%E0%A4%A')).toBeNull();
  });

  it('reads the path back into a target', () => {
    expect(shareTargetFromParam('/place/gong-cha/')).toEqual({
      kind: 'place',
      location: 'gong-cha',
    });
    expect(shareTargetFromParam(undefined)).toBeNull();
  });
});
