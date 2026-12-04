import type { Post } from '../types';

export const whatsNew21: Post = {
  slug: 'whats-new-in-2-1',
  title: "What's new in UT Dining 2.1",
  description:
    'UT Dining 2.1 adds dish ratings, an allergy list, Favorite Alerts, widgets, Live Activities, sharing and more for every UT Austin dining hall.',
  dek: 'Ratings, allergy warnings, widgets and more.',
  category: 'Update',
  date: '2026-12-04',
  draft: true,
  cover: {
    kind: 'phone',
    tone: 'accent',
    src: '/screenshots/food-rating.jpg',
    alt: 'A dish with 78% of 32 ratings liked and an allergy warning for soy and wheat',
  },
  body: {
    kind: 'steps',
    numbered: false,
    steps: [
      {
        title: 'Rate dishes.',
        body: 'Tap Liked it or Not for me on any dish. Menus show how much students liked each one.',
        visual: {
          kind: 'phone',
          src: '/screenshots/food-rating.jpg',
          alt: 'A dish with 78% of 32 ratings liked',
        },
      },
      {
        title: 'Set your allergy list once.',
        body: 'In Settings, tap Allergies. Menus, search and your meal plan warn you about matching dishes.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu-allergies.jpg',
          alt: 'J2 Dining lunch menu warning that a dish contains soy and wheat',
        },
      },
      {
        title: 'Never miss your favorite.',
        body: 'Turn on Favorite Alerts and get a morning heads-up when a dish you love is on the menu.',
        visual: {
          kind: 'notification',
          title: "Mediterranean Chicken is on today's menu",
          body: "It's at J2 Dining for lunch.",
        },
      },
      {
        title: 'Know exactly when it closes.',
        body: 'A Live Activity counts down to closing time on your Lock Screen and in the Dynamic Island.',
        visual: {
          kind: 'phone',
          src: '/screenshots/live-activity.jpg',
          alt: 'Lock Screen with a J2 Dining countdown to closing',
        },
      },
      {
        title: "What's open, on your Home Screen.",
        body: 'Add a widget for open places, the current meal or your favorites.',
      },
      {
        title: 'Share a dish, menu or place.',
        body: 'Tap the share button at the top.',
        visual: {
          kind: 'phone',
          src: '/screenshots/share.jpg',
          alt: 'Share card for Chicken Tikka Masala with calories, protein and carbs',
        },
      },
      {
        title: 'Find places that take how you pay.',
        body: 'On the Map, filter by Dine In Dollars, Bevo Pay, cash or card.',
        visual: {
          kind: 'phone',
          src: '/screenshots/pay-with.jpg',
          alt: 'Map filtered to places that take Dine In Dollars',
        },
      },
      {
        title: 'Plan further ahead.',
        body: 'Menus go up to two weeks out, and you can sort any menu by protein, calories and more.',
      },
      {
        title: 'Spot a mistake? Report it.',
        body: 'Tap Report Wrong Menu at the bottom of a menu, or Report Wrong Info on a place or dish.',
      },
      {
        title: 'Bad Wi-Fi?',
        body: "You keep the menus you had, and can tap Retry when you're back online.",
      },
    ],
  },
  next: {
    title: 'Try the new features.',
    links: [
      { label: 'Hit your protein goal', href: '/blog/protein-at-ut-dining-halls/' },
      { label: 'See menus two weeks ahead', href: '/blog/menus-two-weeks-ahead/' },
      { label: 'Get Favorite Alerts', href: '/blog/favorite-dish-alerts/' },
      { label: 'Everything in 2.1', href: '/changelog/' },
    ],
  },
};
