import { postHref } from './posts';
import type { Post } from './types';

export type Announcement = { href: string; label: string; text: string };

export function homeAnnouncement(list: Post[]): Announcement {
  const yearInFood = list.find((post) => post.slug === 'year-in-food-2026');
  if (yearInFood) {
    return { href: postHref(yearInFood), label: 'Year in Food', text: "See UT's 2026 in food" };
  }
  const whatsNew = list.find((post) => post.slug === 'whats-new-in-2-1');
  return {
    href: whatsNew ? postHref(whatsNew) : '/changelog/',
    label: 'New in 2.1',
    text: 'Dish ratings, allergy warnings and Live Activities',
  };
}
