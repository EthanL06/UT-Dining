import type { Post } from '../types';

export const dietaryFilters: Post = {
  slug: 'dietary-restrictions',
  title: 'Eat at the dining halls with dietary restrictions',
  description:
    'Hide foods with allergens like peanuts, milk or wheat, and show only vegan, vegetarian or halal dishes on every UT dining menu.',
  dek: 'Hide what you avoid. Keep what you eat.',
  category: 'How to',
  date: '2026-12-03',
  cover: {
    kind: 'phone',
    tone: 'soft',
    src: '/screenshots/filters.jpg',
    alt: 'Filters with allergens to avoid and dietary preferences',
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Open Filters.',
        body: 'Tap the filter button next to the meal tabs on any menu, or go to Settings > Filters.',
      },
      {
        title: 'Pick allergens to hide.',
        body: 'Beef, egg, fish, milk, peanuts, pork, shellfish, soy, tree nuts, wheat and sesame seeds.',
        visual: {
          kind: 'phone',
          src: '/screenshots/filters.jpg',
          alt: 'Filters with allergens to avoid and dietary preferences',
        },
      },
      {
        title: 'Pick what to show.',
        body: 'Vegan, vegetarian or halal. Vegetarian includes vegan dishes.',
      },
      {
        title: 'Your filters stay on for every menu.',
        body: 'Tap Reset to clear them.',
      },
    ],
  },
  next: {
    title:
      'Allergen and dietary data comes from University Housing and Dining and may not always be accurate. Check with staff when it matters.',
    links: [],
  },
};
