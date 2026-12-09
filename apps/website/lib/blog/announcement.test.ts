import { describe, expect, it } from 'vitest';
import { homeAnnouncement } from './announcement';
import { allPosts, publishedPosts } from './posts';

describe('homeAnnouncement', () => {
  it('points to the Year in Food post once its post is live', () => {
    expect(homeAnnouncement(publishedPosts(allPosts, 'preview')).href).toBe(
      '/blog/year-in-food-2026/',
    );
  });

  it('keeps the 2.1 link while Year in Food is a draft', () => {
    const live = publishedPosts(
      allPosts.map((post) => (post.slug === 'year-in-food-2026' ? { ...post, draft: true } : post)),
      'production',
    );
    expect(homeAnnouncement(live)).toEqual({
      href: '/blog/whats-new-in-2-1/',
      label: 'New in 2.1',
      text: 'Dish ratings, allergy warnings and Live Activities',
    });
  });
});
