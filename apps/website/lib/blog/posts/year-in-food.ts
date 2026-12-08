import type { Post } from '../types';

export const yearInFood: Post = {
  slug: 'year-in-food-2026',
  title: "UT's 2026 in food",
  description:
    '175,612 dishes at UT Austin dining halls in 2026: the busiest hour of the week, the most dependable dish, and the dishes served only once.',
  dek: 'What the dining halls served this year, and when everyone checked.',
  category: 'Data',
  date: '2026-12-15',
  draft: true,
  cover: {
    kind: 'bars',
    tone: 'accent',
    items: [
      { name: 'Halal Grilled Chicken', value: 311, unit: 'days of Halal Grilled Chicken' },
      { name: 'Chicken dishes', value: 172, unit: 'chicken dishes' },
      { name: 'One night only', value: 102, unit: 'one-night-only dishes' },
      { name: 'Mardi Gras', value: 16, unit: 'Mardi Gras dishes' },
    ],
  },
  body: {
    kind: 'steps',
    numbered: false,
    steps: [
      {
        title: '175,612 dishes.',
        body: 'Every dining hall menu from Jan 1 to Dec 7. 1,956 different dishes, and 670 of them were new this year.',
        visual: { kind: 'yearCard', id: 'dishes' },
      },
      {
        title: 'Monday at noon is the busiest time all week.',
        body: 'Everyone decides on lunch at once. Dinner plans pick up again around 6:00 PM.',
        visual: { kind: 'yearCard', id: 'rush-hour' },
      },
      {
        title: '1 in 14 J2 menu checks happen after 10:00 PM.',
        body: 'The quietest time all year is 5:00 AM.',
        visual: { kind: 'yearCard', id: 'late-night' },
      },
      {
        title: 'Halal Grilled Chicken was on 311 days.',
        body: 'The most dependable dish, and the one you looked up the most.',
        visual: { kind: 'yearCard', id: 'halal-chicken' },
      },
      {
        title: '16 dishes only on Mardi Gras.',
        body: 'J2 and Kins served Crawfish Boil, Calamari and Mini King Cake on Feb 17 and never again.',
        visual: { kind: 'yearCard', id: 'mardi-gras' },
      },
      {
        title: '102 dishes showed up once.',
        body: 'Like the Chocolate Fountain, Funnel Cake and Caramel Apples.',
        visual: { kind: 'yearCard', id: 'one-night' },
      },
      {
        title: '172 different chicken dishes.',
        body: 'Chicken is the most common word on the menu.',
        visual: { kind: 'yearCard', id: 'chicken' },
      },
      {
        title: 'Weekends get half the menu.',
        body: 'A Saturday had about 300 dishes. A Tuesday had over 600.',
        visual: { kind: 'yearCard', id: 'weekends' },
      },
      {
        title: 'Chick-fil-A at WCP was the restaurant you looked up most.',
        body: "Then Jesta' Pizza, Panda Express and Gabriel's Café.",
        visual: { kind: 'yearCard', id: 'restaurants' },
      },
      {
        title: 'Watch it in the app.',
        body: 'Open UT Dining and tap 2026 in Food on Home. If you use favorites or the meal plan, there is a card for your year too. It is worked out on your phone.',
        visual: {
          kind: 'links',
          links: [{ label: 'See every card', href: '/year-in-food/2026/' }],
        },
      },
    ],
  },
  next: {
    title: 'Share any card to your story from the app.',
    links: [{ label: 'See every card', href: '/year-in-food/2026/' }],
  },
};
