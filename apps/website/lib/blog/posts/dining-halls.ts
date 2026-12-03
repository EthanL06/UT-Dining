import type { Post } from '../types';

export const diningHalls: Post = {
  slug: 'ut-dining-halls',
  title: 'Every UT dining hall, at a glance',
  description:
    'Where each UT Austin dining hall is, with hours and meal times for J2, Kins and JCL, updated daily.',
  dek: 'Where each one is, with its hours and meal times.',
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
      },
      {
        name: 'Kins Dining',
        short: 'Kins',
        where: 'Northwest · Kinsolving Hall',
      },
      {
        name: 'JCL Dining',
        short: 'JCL',
        where: 'South · Jester Center ground floor',
      },
    ],
  },
  next: {
    title: "See what's open right now.",
    links: [],
  },
};
