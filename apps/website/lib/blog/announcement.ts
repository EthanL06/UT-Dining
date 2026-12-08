import { postHref } from './posts';
import type { Post } from './types';

export type Announcement = { href: string; label: string; text: string };

export function homeAnnouncement(list: Post[]): Announcement {
  if (list.some((post) => post.slug === 'year-in-food-2026')) {
    return { href: '/year-in-food/2026/', label: 'Year in Food', text: "See UT's 2026 in food" };
  }
  const whatsNew = list.find((post) => post.slug === 'whats-new-in-2-1');
  return {
    href: whatsNew ? postHref(whatsNew) : '/changelog/',
    label: 'New in 2.1',
    text: 'Dish ratings, allergy warnings and Live Activities',
  };
}
