import type { Post } from '../types';

export const mealPlan: Post = {
  slug: 'meal-plan',
  title: 'Plan your day of meals in 2 minutes',
  description:
    "Add foods from any UT dining menu to Meal Plan and see the day's calories, protein, carbs and fat add up.",
  dek: 'Pick your meals, see your totals.',
  category: 'How to',
  date: '2026-12-03',
  cover: {
    kind: 'phone',
    tone: 'plain',
    src: '/screenshots/mealplan.jpg',
    alt: 'Meal Plan with daily calorie and macro totals',
  },
  body: {
    kind: 'steps',
    numbered: true,
    steps: [
      {
        title: 'Press and hold a food, then Add to Meal Plan.',
        visual: {
          kind: 'phone',
          src: '/screenshots/menu.jpg',
          alt: 'A dining hall menu',
        },
      },
      { title: 'Set your servings.' },
      {
        title: 'Watch the day add up.',
        body: 'Calories, protein, carbs and fat, per meal and for the whole day.',
        visual: {
          kind: 'phone',
          src: '/screenshots/mealplan.jpg',
          alt: 'Meal Plan with daily calorie and macro totals',
        },
      },
      { title: 'Swipe the days to plan tomorrow.' },
    ],
  },
  next: {
    title: 'Pick the best foods first.',
    links: [{ label: 'Hit your protein goal', href: '/blog/protein-at-ut-dining-halls/' }],
  },
};
