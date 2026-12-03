import type { Post } from '../types';

export const openData: Post = {
  slug: 'ut-dining-open-data',
  title: 'Free UT dining data for your class project',
  description:
    'Every UT Austin dining menu since July 2025, with nutrition and allergens, as free JSON and CSV files.',
  dek: 'Every menu since July 2025, as JSON and CSV.',
  category: 'Data',
  date: '2026-12-03',
  cover: {
    kind: 'code',
    tone: 'strong',
    lines: ['menus/2026/2026-12-02.json', 'dishes.csv', 'locations.csv'],
  },
  body: {
    kind: 'steps',
    numbered: false,
    steps: [
      {
        title: 'Every menu since Jul 27, 2025.',
        body: 'Over 7,600 dishes with nutrition and allergens, plus every place with its hours. Updated twice a day.',
      },
      {
        title: 'Load a day in a few lines.',
        visual: {
          kind: 'code',
          code: [
            'import json, urllib.request',
            'base = "https://raw.githubusercontent.com/EthanL06/ut-dining-data/main"',
            'day = json.load(urllib.request.urlopen(f"{base}/menus/2026/2026-12-02.json"))',
            'dishes = {d["id"]: d for d in json.load(urllib.request.urlopen(f"{base}/dishes.json"))}',
          ].join('\n'),
        },
      },
      {
        title: 'Ideas to start with.',
        body: 'Protein per calorie by hall. How often a dish comes back. Allergen-free picks by day.',
      },
    ],
  },
  next: {
    title: "It's not an official UT source, so check anything important.",
    links: [{ label: 'Get the data', href: 'https://github.com/EthanL06/ut-dining-data' }],
  },
};
