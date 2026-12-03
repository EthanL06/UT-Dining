import type { Post } from '../types';

export const diningHalls: Post = {
  slug: 'ut-dining-halls',
  title: 'Every UT dining hall, at a glance',
  description:
    'Hours, meal times and what each UT Austin dining hall is known for: J2, Kins and JCL, updated daily.',
  dek: 'Hours, meal times and what each is known for.',
  category: 'Guide',
  date: '2026-12-03',
  cover: { kind: 'hours', tone: 'strong' },
  body: {
    kind: 'diningHalls',
    halls: [
      {
        name: 'J2 Dining',
        short: 'J2',
        where: 'South · Jester Center 2nd floor',
        knownFor: 'Top-9 allergen-free line',
      },
      {
        name: 'Kins Dining',
        short: 'Kins',
        where: 'Northwest · Kinsolving Hall',
        knownFor: 'Outdoor patio seating',
      },
      {
        name: 'JCL Dining',
        short: 'JCL',
        where: 'South · Jester Center ground floor',
        knownFor: 'Lunch and dinner lines',
      },
    ],
  },
  next: {
    title: "See what's open right now.",
    links: [],
  },
};
