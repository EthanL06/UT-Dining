import { diningHalls } from './posts/dining-halls';
import { mealPlan } from './posts/meal-plan';
import { microwaves } from './posts/microwaves';
import { openData } from './posts/open-data';
import { protein } from './posts/protein';
import { twoWeeks } from './posts/two-weeks';
import type { Post } from './types';

export const posts: Post[] = [protein, diningHalls, openData, mealPlan, microwaves, twoWeeks];

export function getPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}

export function postHref(post: Post) {
  return `/blog/${post.slug}/`;
}
