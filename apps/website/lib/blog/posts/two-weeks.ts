import type { Post } from '../types';

export const twoWeeks: Post = {
  slug: 'menus-two-weeks-ahead',
  title: 'See menus two weeks ahead',
  description:
    "Scroll a UT dining hall's dates in UT Dining to see menus up to two weeks ahead, and look back at past days.",
  dek: "Know what's for dinner next Thursday.",
  category: 'How to',
  date: '2026-12-03',
  draft: true,
  cover: { kind: 'dates', tone: 'plain' },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Open a dining hall from Home.',
        visual: { kind: 'phone', src: '/screenshots/menu.jpg', alt: 'A dining hall menu' },
      },
      {
        title: 'Swipe the dates above the meal tabs and tap a day.',
        body: 'About two weeks ahead, and back through past days. Days with no menu are dimmed.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu-future.jpg',
          alt: 'J2 dinner menu for Dec 12 with a Today button next to the date',
        },
      },
      { title: 'Tap Today next to the date to jump back.' },
    ],
  },
  next: {
    title: 'UT posts menus as it plans them, so later days can still change.',
    links: [],
  },
};
