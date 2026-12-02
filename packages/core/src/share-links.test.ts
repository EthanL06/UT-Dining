import { describe, expect, it } from 'vitest';
import {
  dishShareMessage,
  dishShareTarget,
  findBySlug,
  menuShareMessage,
  menuShareTarget,
  parseSharePath,
  placeShareTarget,
  sharePath,
  shareUrl,
  slugify,
} from './share-links.ts';

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('J2 Dining')).toBe('j2-dining');
    expect(slugify('Mediterranean Chicken')).toBe('mediterranean-chicken');
  });

  it('drops accents, apostrophes and odd characters', () => {
    expect(slugify("Jesta' Pizza")).toBe('jesta-pizza');
    expect(slugify('Crème Brûlée')).toBe('creme-brulee');
    expect(slugify('Mac & Cheese (V)')).toBe('mac-and-cheese-v');
    expect(slugify('  --Hot  Dog--  ')).toBe('hot-dog');
  });
});

describe('share paths', () => {
  const dish = dishShareTarget({
    location: 'J2 Dining',
    date: '2026-12-02',
    meal: 'Lunch',
    name: 'Mediterranean Chicken',
  });

  it('builds a dish link', () => {
    expect(shareUrl(dish)).toBe(
      'https://utdining.app/dish/j2-dining/2026-12-02/lunch/mediterranean-chicken/',
    );
  });

  it('builds menu and place links', () => {
    expect(
      sharePath(menuShareTarget({ location: 'Kins Dining', date: '2026-12-02', meal: 'Dinner' })),
    ).toBe('/menu/kins-dining/2026-12-02/dinner/');
    expect(sharePath(placeShareTarget('Gong Cha'))).toBe('/place/gong-cha/');
  });

  it('parses what it builds', () => {
    expect(parseSharePath(sharePath(dish))).toEqual(dish);
    expect(parseSharePath('/menu/kins-dining/2026-12-02/dinner')).toEqual({
      kind: 'menu',
      location: 'kins-dining',
      date: '2026-12-02',
      meal: 'dinner',
    });
    expect(parseSharePath('/place/gong-cha/?utm=x')).toEqual({
      kind: 'place',
      location: 'gong-cha',
    });
  });

  it('rejects anything else', () => {
    expect(parseSharePath('/')).toBeNull();
    expect(parseSharePath('/changelog/')).toBeNull();
    expect(parseSharePath('/dish/j2-dining/tomorrow/lunch/x/')).toBeNull();
    expect(parseSharePath('/menu/J2 Dining/2026-12-02/lunch/')).toBeNull();
    expect(parseSharePath('/place/gong-cha/extra/')).toBeNull();
    expect(parseSharePath('/menu/kins-dining/2026-12-02/')).toBeNull();
  });
});

describe('findBySlug', () => {
  it('matches a name by its slug', () => {
    const rows = [{ name: 'J2 Dining' }, { name: 'JCL Dining' }, { name: null }];
    expect(findBySlug(rows, 'jcl-dining', (row) => row.name)).toEqual({ name: 'JCL Dining' });
    expect(findBySlug(rows, 'kins-dining', (row) => row.name)).toBeUndefined();
  });
});

describe('share messages', () => {
  it('names the day relative to today in Central time', () => {
    const dish = { name: 'Queso', location: 'J2 Dining', meal: 'Dinner' };
    expect(dishShareMessage({ ...dish, date: '2026-12-02' }, '2026-12-02')).toBe(
      'Queso is at J2 Dining for dinner today',
    );
    expect(dishShareMessage({ ...dish, date: '2026-12-03' }, '2026-12-02')).toBe(
      'Queso is at J2 Dining for dinner tomorrow',
    );
    expect(dishShareMessage({ ...dish, date: '2026-12-05' }, '2026-12-02')).toBe(
      'Queso is at J2 Dining for dinner on Sat, Dec 5',
    );
  });

  it('writes a menu message', () => {
    expect(
      menuShareMessage(
        { location: 'Kins Dining', meal: 'Lunch', date: '2026-12-02' },
        '2026-12-02',
      ),
    ).toBe("Here's what Kins Dining has for lunch today");
  });
});
