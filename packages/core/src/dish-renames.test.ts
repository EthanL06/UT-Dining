import { describe, expect, it } from 'vitest';
import {
  type DishRenameCandidate,
  dishLinkMessage,
  linkedLine,
  renameKey,
  renameNewLine,
  renameOldLine,
  renameScoreLine,
  shortHallName,
  toDishLinkResult,
} from './dish-renames.ts';

const candidate: DishRenameCandidate = {
  dish_id: 424,
  dish_name: 'Diced Chicken',
  halls: ['J2 Dining', 'Kins Dining'],
  first_served: '2026-11-30',
  other_dish_id: 425,
  other_name: 'Diced Chicken Breast',
  other_halls: ['J2 Dining', 'Kins Dining'],
  other_last_served: '2026-11-05',
  liked: 10,
  total: 12,
  recipe: '111120',
};

describe('dish renames', () => {
  it('shortens hall names', () => {
    expect(shortHallName('J2 Dining')).toBe('J2');
    expect(shortHallName('Jester City Market')).toBe('Jester City Market');
  });

  it('describes both sides of a suggestion', () => {
    expect(renameNewLine(candidate)).toBe('J2, Kins · since Nov 30');
    expect(renameOldLine(candidate)).toBe('J2, Kins · last Nov 5');
    expect(renameScoreLine(candidate)).toBe('83% · 12 ratings');
    expect(renameKey(candidate)).toBe('424>425');
  });

  it('describes a link in Central time', () => {
    expect(
      linkedLine({
        dish_id: 1,
        dish_name: 'Caribbean Fish Fillet',
        linked_to: 2,
        linked_to_name: 'Caribbean Cod',
        linked_at: '2026-12-03T02:00:00Z',
        linked_by: 'admin cli',
      }),
    ).toBe('Linked Dec 2 by admin cli');
    expect(
      linkedLine({
        dish_id: 1,
        dish_name: 'A',
        linked_to: 2,
        linked_to_name: 'B',
        linked_at: null,
        linked_by: null,
      }),
    ).toBe('Linked');
  });

  it('reads results and words them', () => {
    expect(toDishLinkResult('linked')).toBe('linked');
    expect(() => toDishLinkResult('nope')).toThrow();
    expect(
      dishLinkMessage('linked', { dish: 'Diced Chicken', other: 'Diced Chicken Breast' }),
    ).toBe('Diced Chicken now shows the score of Diced Chicken Breast.');
    expect(dishLinkMessage('unlinked', { dish: 'Diced Chicken' })).toBe(
      'Diced Chicken has its own score again.',
    );
  });
});
