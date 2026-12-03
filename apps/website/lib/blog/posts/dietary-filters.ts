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
        title: 'On any menu, tap the filter button next to Breakfast, Lunch and Dinner.',
        body: 'You can also open them from Settings > Filters.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu.jpg',
          alt: 'A dining hall menu with the filter button next to the meal tabs',
        },
      },
      {
        title: 'Under Hide foods with, tap each allergen you avoid.',
        body: 'Beef, egg, fish, milk, peanuts, pork, shellfish, soy, tree nuts, wheat and sesame seeds.',
        visual: {
          kind: 'phone',
          src: '/screenshots/filters.jpg',
          alt: 'Filters with allergens to avoid and dietary preferences',
        },
      },
      {
        title: 'Under Only show, tap Vegan, Vegetarian or Halal.',
        body: 'Vegetarian includes vegan dishes.',
      },
      {
        title: 'Tap Done. Your filters stay on for every menu.',
        body: 'Tap Reset at the top of Filters to clear them.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu-filtered.jpg',
          alt: 'J2 dinner menu showing only vegetarian foods',
        },
      },
    ],
  },
  next: {
    title:
      'Allergen and dietary data comes from University Housing and Dining and may not always be accurate. Check with staff when it matters.',
    links: [],
  },
};
