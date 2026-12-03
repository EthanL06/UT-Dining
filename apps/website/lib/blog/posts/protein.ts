import type { Post } from '../types';

export const protein: Post = {
  slug: 'protein-at-ut-dining-halls',
  title: 'Hit your protein goal at the dining halls',
  description:
    'Sort any UT dining hall menu by protein in UT Dining and see the best picks for your meal first.',
  dek: 'Sort any menu by protein in two taps.',
  category: 'Guide',
  date: '2026-12-03',
  draft: true,
  cover: {
    kind: 'phone',
    tone: 'accent',
    src: '/screenshots/sorted.jpg',
    alt: 'J2 lunch menu sorted by highest protein',
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Open a dining hall from Home, then tap Breakfast, Lunch or Dinner.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu.jpg',
          alt: 'J2 lunch menu with a week strip and meal picker',
        },
      },
      {
        title: 'Tap the filter button next to the meal tabs, then set Sort by to Highest Protein.',
        visual: {
          kind: 'phone',
          src: '/screenshots/sort.jpg',
          alt: 'Filters with Sort by set to Highest Protein',
        },
      },
      {
        title: 'Tap Done. The most protein is now at the top.',
        body: 'Your allergen and diet filters still apply.',
        visual: {
          kind: 'phone',
          src: '/screenshots/sorted.jpg',
          alt: 'J2 lunch menu sorted by highest protein',
        },
      },
    ],
  },
  next: {
    title: 'Add it up with Meal Plan.',
    links: [{ label: 'Plan your day in 2 minutes', href: '/blog/meal-plan/' }],
  },
};
