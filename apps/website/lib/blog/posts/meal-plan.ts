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
        title: 'On any menu, press and hold a food, then tap Add to Meal Plan.',
        visual: {
          kind: 'phone',
          src: '/screenshots/longpress.jpg',
          alt: 'A food held down on a menu with Add to Meal Plan',
        },
      },
      {
        title: 'On Home, tap Meal Plan.',
        visual: {
          kind: 'phone',
          src: '/screenshots/home.jpg',
          alt: 'Home with the Favorites and Meal Plan buttons',
        },
      },
      {
        title: 'Tap + or − to set your servings, or tap the number to type a half serving.',
        body: 'Calories, protein, carbs and fat, per meal and for the whole day.',
        visual: {
          kind: 'phone',
          src: '/screenshots/mealplan.jpg',
          alt: 'Meal Plan with daily calorie and macro totals',
        },
      },
      {
        title: 'Pick another day on a menu to plan ahead or add what you already ate.',
      },
    ],
  },
  next: {
    title: 'Not sure where to eat?',
    links: [
      { label: 'Find a dish at every hall', href: '/blog/find-a-dish-at-every-dining-hall/' },
    ],
  },
};
