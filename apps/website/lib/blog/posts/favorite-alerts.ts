import type { Post } from '../types';

const alert = {
  title: "Mediterranean Chicken is on today's menu",
  body: "It's at J2 Dining for lunch.",
};

export const favoriteAlerts: Post = {
  slug: 'favorite-dish-alerts',
  title: 'Get notified when your favorite dish is served',
  description:
    'Turn on Favorite Alerts in UT Dining and get a morning notification when a dish you favorited is on a UT dining hall menu.',
  dek: 'Never miss your favorite again.',
  category: 'How to',
  date: '2026-12-03',
  draft: true,
  cover: { kind: 'notification', tone: 'accent', ...alert },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Favorite the dishes you love.',
        body: 'Tap the heart on any dish. They all show up in Favorites.',
        visual: {
          kind: 'phone',
          src: '/screenshots/favorites.jpg',
          alt: 'Favorites on a menu today',
        },
      },
      {
        title: 'Turn on Favorite Alerts.',
        body: 'In Settings, under App Permissions. Notifications need to be on.',
        visual: {
          kind: 'toggle',
          title: 'Favorite Alerts',
          subtitle: 'A morning heads-up when a favorite is on the menu',
        },
      },
      {
        title: 'Get a heads-up in the morning.',
        body: 'At most one a day, naming the hall and the meal. Tap it to open the menu.',
        visual: { kind: 'notification', ...alert },
      },
    ],
  },
  next: {
    title: 'Find more to love.',
    links: [{ label: 'Search every hall', href: '/blog/find-a-dish-at-every-dining-hall/' }],
  },
};
