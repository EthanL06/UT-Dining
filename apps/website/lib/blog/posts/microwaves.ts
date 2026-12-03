import type { Post } from '../types';

export const microwaves: Post = {
  slug: 'microwaves-on-campus',
  title: 'Where to find a microwave on campus',
  description:
    'Every microwave on the UT Austin campus, with the floor and room, and how to find them on the UT Dining map.',
  dek: 'Bring lunch, heat it up.',
  category: 'How to',
  date: '2026-12-03',
  cover: {
    kind: 'phone',
    tone: 'plain',
    src: '/screenshots/map-search.jpg',
    alt: 'Map search with a Microwaves button',
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'On the Map tab, tap the search bar, then tap Microwaves.',
        visual: {
          kind: 'phone',
          src: '/screenshots/map-search.jpg',
          alt: 'Map search with a Microwaves button',
        },
      },
      {
        title: 'Tap a microwave in the list to see its building, floor and room.',
        visual: {
          kind: 'places',
          items: [
            { name: 'Texas Union (UNB)', note: '1st floor, near Tower Burger and Fries' },
            { name: 'Powers Center (WCP)', note: "Ground floor, next to Hook 'em Hut" },
            { name: 'Student Services Building (SSB)', note: 'Ground floor, vending machine area' },
            {
              name: 'Norman Hackerman Building (NHB)',
              note: '2nd to 6th floors, break areas near the east stairwell',
            },
            { name: 'Sutton Hall (SUT)', note: '2nd floor, Student Lounge (2.134)' },
            {
              name: 'Art Building & Museum (ART)',
              note: '1st floor, Mary Crouch Student Room',
            },
            {
              name: 'Graduate School of Business (GSB)',
              note: "3rd floor Student Lounge (3.328), near O's Cafe",
            },
            {
              name: 'Dealey Center for New Media (DMC)',
              note: '3rd floor Grad Student Lounge (3.108). Graduate students only',
            },
            { name: 'Patton Hall (RLP)', note: '2nd floor, LAH office. LAH students only' },
          ],
        },
      },
    ],
  },
  next: {
    title: 'Plan the rest of the day.',
    links: [{ label: 'Every dining hall at a glance', href: '/blog/ut-dining-halls/' }],
  },
};
