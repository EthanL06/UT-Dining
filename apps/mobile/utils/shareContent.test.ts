import { describe, expect, it } from 'vitest';
import { dishShareContent, menuShareContent } from './shareContent';

describe('dishShareContent', () => {
  it('builds the card, link and message', () => {
    const content = dishShareContent(
      {
        name: 'Mediterranean Chicken',
        location: 'J2 Dining',
        meal: 'Lunch',
        date: '2026-12-02',
        nutrition: { calories: '340', protein: '38.4g', total_carbohydrates: '9g' },
      },
      '2026-12-02',
    );
    expect(content).toMatchObject({
      kind: 'dish',
      url: 'https://utdining.app/dish/j2-dining/2026-12-02/lunch/mediterranean-chicken/',
      message:
        'Mediterranean Chicken is at J2 Dining for lunch today https://utdining.app/dish/j2-dining/2026-12-02/lunch/mediterranean-chicken/',
      eyebrow: 'J2 Dining · Lunch · Wed, Dec 2',
      facts: [
        { value: '340', label: 'cal' },
        { value: '38g', label: 'protein' },
        { value: '9g', label: 'carbs' },
      ],
    });
  });

  it('leaves out facts UT did not list', () => {
    const content = dishShareContent(
      { name: 'Water', location: 'J2 Dining', meal: 'Lunch', date: '2026-12-02', nutrition: null },
      '2026-12-02',
    );
    expect(content.kind === 'dish' && content.facts).toEqual([]);
  });
});

describe('menuShareContent', () => {
  it('shows the first dish of each station and counts the rest', () => {
    const content = menuShareContent(
      {
        location: 'Kins Dining',
        meal: 'Dinner',
        date: '2026-12-03',
        categories: [
          { foods: ['Orange Chicken', 'Fried Rice'] },
          { foods: ['Pho'] },
          { foods: [] },
          { foods: ['Salad', 'Croutons'] },
          { foods: ['Cake'] },
          { foods: ['Cookie'] },
        ],
      },
      '2026-12-02',
    );
    expect(content).toMatchObject({
      kind: 'menu',
      eyebrow: 'Dinner · Thu, Dec 3',
      dishes: ['Orange Chicken', 'Pho', 'Salad', 'Cake'],
      more: 3,
      url: 'https://utdining.app/menu/kins-dining/2026-12-03/dinner/',
    });
  });
});
