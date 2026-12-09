import { describe, expect, it } from 'vitest';
import { dishShareContent, eventShareContent, menuShareContent } from './shareContent';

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

describe('eventShareContent', () => {
  it('links to the event on the website', () => {
    expect(
      eventShareContent({
        key: 'late-night-breakfast-5:2026-12-08',
        title: 'Late Night Breakfast',
        day: 'Today',
        times: '10:00 PM to 12:00 AM',
        place: 'J2 Dining',
      }),
    ).toEqual({
      kind: 'event',
      url: 'https://utdining.app/events/#late-night-breakfast-5-2026-12-08',
      message:
        'Late Night Breakfast, today at J2 Dining https://utdining.app/events/#late-night-breakfast-5-2026-12-08',
      title: 'Late Night Breakfast',
      eyebrow: 'Today · 10:00 PM to 12:00 AM',
      place: 'J2 Dining',
    });
  });

  it('names the day when it is further out', () => {
    const content = eventShareContent({
      key: 'farm-stand:2026-12-11',
      title: 'UT Farm Stand Market',
      day: 'Friday, Dec 11',
      times: '10:00 AM to 02:00 PM',
      place: null,
    });
    expect(content.message).toBe(
      'UT Farm Stand Market, on Friday, Dec 11 https://utdining.app/events/#farm-stand-2026-12-11',
    );
  });
});
