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
        visual: {
          kind: 'links',
          links: [
            { label: 'Download days on the Data page', href: '/data/' },
            {
              label: 'Browse the files on GitHub',
              href: 'https://github.com/EthanL06/ut-dining-data',
            },
          ],
        },
      },
      {
        title: 'Load a day in a few lines.',
        visual: {
          kind: 'code',
          code: [
            'import json, urllib.request',
            'base = ("https://raw.githubusercontent.com"',
            '        "/EthanL06/ut-dining-data/main")',
            'get = lambda path: json.load(urllib.request.urlopen(f"{base}/{path}"))',
            'day = get("menus/2026/2026-12-02.json")',
            'dishes = {d["id"]: d for d in get("dishes.json")}',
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
    links: [
      { label: 'Data page', href: '/data/' },
      { label: 'GitHub', href: 'https://github.com/EthanL06/ut-dining-data' },
    ],
  },
};
