import { siteEnvironment } from '../environment';
import { dietaryFilters } from './posts/dietary-filters';
import { diningEvents } from './posts/dining-events';
import { diningHalls } from './posts/dining-halls';
import { favoriteAlerts } from './posts/favorite-alerts';
import { mealPlan } from './posts/meal-plan';
import { microwaves } from './posts/microwaves';
import { openData } from './posts/open-data';
import { protein } from './posts/protein';
import { search } from './posts/search';
import { twoWeeks } from './posts/two-weeks';
import { whatsNew21 } from './posts/whats-new-2-1';
import { yearInFood } from './posts/year-in-food';
import type { Post } from './types';

export const allPosts: Post[] = [
  diningEvents,
  yearInFood,
  whatsNew21,
  protein,
  diningHalls,
  search,
  dietaryFilters,
  openData,
  mealPlan,
  favoriteAlerts,
  microwaves,
  twoWeeks,
];

export function publishedPosts(list: Post[], environment: string | undefined = siteEnvironment()) {
  return environment === 'production' ? list.filter((post) => !post.draft) : list;
}

export const posts = publishedPosts(allPosts);

export function getPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}

export function postHref(post: Post) {
  return `/blog/${post.slug}/`;
}
