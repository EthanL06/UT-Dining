import { sharePath } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { shareTargets } from './share-targets';

const locations = [
  { id: 'a', name: 'J2 Dining' },
  { id: 'b', name: "Jesta' Pizza" },
  { id: 'c', name: null },
];

const menus = [
  {
    id: 1,
    name: 'Lunch',
    date: '2026-12-03',
    location_id: 'a',
    menu_category: [{ food_item: [{ name: 'Chile Con Queso' }, { name: null }] }],
  },
  {
    id: 2,
    name: 'Lunch',
    date: '2026-12-10',
    location_id: 'a',
    menu_category: [{ food_item: [{ name: 'Baja Bowl' }] }],
  },
  { id: 3, name: 'Dinner', date: '2026-12-03', location_id: 'missing', menu_category: [] },
];

describe('shareTargets', () => {
  const paths = shareTargets(locations, menus, ['2026-12-03', '2026-12-04']).map((target) =>
    target.kind === 'dish' ? `dish:${target.dish}` : `${target.kind}:${target.location}`,
  );

  it('lists every named place and every menu with a known place', () => {
    expect(paths).toContain('place:j2-dining');
    expect(paths).toContain('place:jesta-pizza');
    expect(paths.filter((path) => path === 'menu:j2-dining')).toHaveLength(2);
    expect(paths).not.toContain('menu:missing');
  });

  it('lists dishes only for the given dates', () => {
    expect(paths).toContain('dish:chile-con-queso');
    expect(paths).not.toContain('dish:baja-bowl');
  });

  it('lists each share link once', () => {
    const doubled = shareTargets(locations, [...menus, ...menus], ['2026-12-03']).map(sharePath);
    expect(new Set(doubled).size).toBe(doubled.length);
  });
});
