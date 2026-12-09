import type { Post } from '../types';

const alert = {
  title: 'Late Night Breakfast starts in 30 minutes',
  body: '10:00 PM to 12:00 AM at J2 Dining.',
};

export const diningEvents: Post = {
  slug: 'dining-events',
  title: 'Never miss Late Night Breakfast again',
  description:
    'UT Dining now shows food events at UT dining halls, like Late Night Breakfast, farm stands and tastings, with an optional heads-up before they start.',
  dek: 'Food events at UT, right next to the menus.',
  category: 'How to',
  date: '2026-12-09',
  draft: true,
  cover: { kind: 'notification', tone: 'accent', ...alert },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: "See today's events on Home.",
        body: 'When something is on today, it shows under Favorites and Meal Plan. Tap it for the time, the place and how busy it is.',
      },
      {
        title: "Tap All Events to see what's coming up.",
        body: "It's in Settings under Quick Links too. Events are grouped by day, and a hall's page shows its own.",
      },
      {
        title: 'In Settings, under App Permissions, turn on Event Alerts.',
        body: 'Notifications need to be on too.',
      },
      {
        title: 'Get a heads-up 30 minutes before.',
        body: 'Tap it to open the event.',
        visual: { kind: 'notification', ...alert },
      },
    ],
  },
  next: {
    title: 'See every event.',
    links: [{ label: 'Dining events', href: '/events/' }],
  },
};
