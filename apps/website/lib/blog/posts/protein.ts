import type { Post } from '../types';

export const protein: Post = {
  slug: 'protein-at-ut-dining-halls',
  title: 'Hit your protein goal at the dining halls',
  description:
    'Sort any UT dining hall menu by protein in UT Dining and see the best picks for your meal first.',
  dek: 'Sort any menu by protein in two taps.',
  category: 'Guide',
  date: '2026-12-03',
  cover: {
    kind: 'phone',
    tone: 'accent',
    src: '/screenshots/menu.jpg',
    alt: 'J2 lunch menu with a week strip and meal picker',
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Open a dining hall and pick a meal.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu.jpg',
          alt: 'J2 lunch menu with a week strip and meal picker',
        },
      },
      { title: 'Tap Filters, then Sort by Protein.', visual: { kind: 'sortMenu' } },
      {
        title: 'The best picks rise to the top.',
        body: 'Your allergen and diet filters still apply.',
        visual: {
          kind: 'ranked',
          caption: 'Kins · Lunch · Dec 2',
          title: 'Highest Protein',
          items: [
            { name: 'Rosemary Chicken', value: 33.8, unit: 'g' },
            { name: 'Gyro Meat', value: 29.3, unit: 'g' },
            { name: 'Halal Grilled Chicken', value: 22.4, unit: 'g' },
            { name: 'Hamburger', value: 19.9, unit: 'g' },
          ],
        },
      },
    ],
  },
  next: {
    title: 'Add it up with Meal Plan.',
    links: [{ label: 'Plan your day in 2 minutes', href: '/blog/meal-plan/' }],
  },
};
