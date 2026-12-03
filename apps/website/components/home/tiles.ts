export type TileVisual =
  | { kind: 'phone'; src: string; alt: string }
  | { kind: 'shot'; src: string; alt: string; focus: string; size?: 'narrow' }
  | { kind: 'widgets' }
  | { kind: 'ratings' }
  | { kind: 'allergies' };

export type TileSize = 'hero' | 'half' | 'third';

export type TileTone = 'plain' | 'accent' | 'strong';

export type Tile = {
  title: string;
  body: string;
  size: TileSize;
  tone: TileTone;
  visual: TileVisual;
};

export const tiles: Tile[] = [
  {
    title: 'Open now',
    body: 'Every dining hall, café and food truck, nearest first, with a countdown to closing.',
    size: 'hero',
    tone: 'accent',
    visual: {
      kind: 'phone',
      src: '/screenshots/open-now.jpg',
      alt: 'Home screen listing places open now, nearest first, with closing countdowns',
    },
  },
  {
    title: 'Every menu',
    body: 'Two weeks ahead, every meal.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/menu.jpg',
      alt: 'J2 Dining lunch menu with dishes and calories',
      focus: 'object-[center_64%]',
    },
  },
  {
    title: 'Search',
    body: 'Find any food in a second.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/search.jpg',
      alt: "Search results listing foods on today's menus with calories",
      focus: 'object-[center_29%]',
    },
  },
  {
    title: 'Nutrition',
    body: 'Calories, macros and allergens.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/food.jpg',
      alt: 'Food detail with calories and macros',
      focus: 'object-[center_20%]',
    },
  },
  {
    title: 'Allergy warnings',
    body: 'Set your allergies once.',
    size: 'third',
    tone: 'plain',
    visual: { kind: 'allergies' },
  },
  {
    title: 'Favorites',
    body: 'Where your favorites are today.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/favorites.jpg',
      alt: 'Favorites split into on a menu today and not today',
      focus: 'object-[center_10%]',
    },
  },
  {
    title: 'Widgets',
    body: "What's open, at a glance.",
    size: 'third',
    tone: 'strong',
    visual: { kind: 'widgets' },
  },
  {
    title: 'Dish ratings',
    body: 'See what other students liked.',
    size: 'third',
    tone: 'plain',
    visual: { kind: 'ratings' },
  },
  {
    title: 'Live Activities',
    body: 'Closing time on your Lock Screen.',
    size: 'third',
    tone: 'strong',
    visual: {
      kind: 'shot',
      src: '/screenshots/live-activity.jpg',
      alt: 'Lock Screen with a J2 Dining countdown to closing',
      focus: 'object-[center_92%]',
    },
  },
  {
    title: 'Meal Plan',
    body: 'Build your day and watch the totals add up.',
    size: 'half',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/mealplan.jpg',
      alt: 'Meal Plan with daily calorie and macro totals',
      focus: 'object-[center_55%]',
    },
  },
  {
    title: 'Campus map',
    body: '50+ places, with directions and menus a tap away.',
    size: 'half',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/map-card.jpg',
      alt: 'Campus map with a place card showing hours and directions',
      focus: 'object-[center_62%]',
    },
  },
  {
    title: 'Share',
    body: 'Send a menu or a dish to friends.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/share.jpg',
      alt: 'Share card for Chicken Tikka Masala with calories, protein and carbs',
      focus: 'object-[center_67%]',
    },
  },
  {
    title: 'Pay with',
    body: 'Only places that take how you pay.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/pay-with.jpg',
      alt: 'Map filtered to places that take Dine In Dollars',
      focus: 'object-[center_50%]',
    },
  },
  {
    title: 'Quick actions',
    body: 'Press and hold the app icon.',
    size: 'third',
    tone: 'plain',
    visual: {
      kind: 'shot',
      src: '/screenshots/quick-actions.jpg',
      alt: 'Quick actions on the app icon: Favorites, Map, J2 Dining and JCL Dining',
      focus: 'object-top',
      size: 'narrow',
    },
  },
];

export const tileScreenshots = tiles.flatMap((tile) =>
  tile.visual.kind === 'phone' || tile.visual.kind === 'shot' ? [tile.visual.src] : [],
);
