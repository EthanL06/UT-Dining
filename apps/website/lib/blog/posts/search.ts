import type { Post } from '../types';

export const search: Post = {
  slug: 'find-a-dish-at-every-dining-hall',
  title: 'Find a dish across every dining hall',
  description:
    "Search today's menus at every UT dining hall at once in UT Dining, and see where and when a dish is served.",
  dek: 'One search, every hall, every meal.',
  category: 'How to',
  date: '2026-12-03',
  cover: {
    kind: 'phone',
    tone: 'plain',
    src: '/screenshots/search.jpg',
    alt: "Search results for chicken across today's menus",
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      { title: 'Tap the search button in the tab bar.' },
      {
        title: 'Type a dish.',
        body: "Every match on today's menus shows up, with the hall, the meal and the calories.",
        visual: {
          kind: 'phone',
          src: '/screenshots/search.jpg',
          alt: "Search results for chicken across today's menus",
        },
      },
      { title: 'Tap a result for its nutrition and allergens.' },
      {
        title: 'Already at a hall? Search just that menu.',
        body: 'Use the search field at the top of any menu.',
        visual: { kind: 'phone', src: '/screenshots/menu.jpg', alt: 'A dining hall menu' },
      },
    ],
  },
  next: {
    title: 'Avoid an allergen?',
    links: [{ label: 'Eat with dietary restrictions', href: '/blog/dietary-restrictions/' }],
  },
};
