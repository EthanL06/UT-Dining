import { describe, expect, it } from 'vitest';
import { allPosts, getPost, posts, publishedPosts } from './posts';

describe('publishedPosts', () => {
  const list = posts.map((post, index) => ({ ...post, draft: index === 0 }));

  it('hides drafts on the production site', () => {
    expect(publishedPosts(list, 'production')).toHaveLength(list.length - 1);
  });

  it('keeps drafts on previews and local builds', () => {
    expect(publishedPosts(list, 'preview')).toHaveLength(list.length);
    expect(publishedPosts(list, undefined)).toHaveLength(list.length);
  });
});

describe('posts', () => {
  it('has unique slugs', () => {
    expect(new Set(posts.map((post) => post.slug)).size).toBe(posts.length);
  });

  it('links only to posts that exist', () => {
    const links = posts.flatMap((post) => post.next.links.map((link) => link.href));
    for (const href of links.filter((link) => link.startsWith('/blog/'))) {
      expect(getPost(href.split('/')[2] ?? '')).toBeDefined();
    }
  });

  it('never links a live post to a draft', () => {
    const live = publishedPosts(allPosts, 'production');
    const slugs = new Set(live.map((post) => post.slug));
    for (const post of live) {
      for (const link of post.next.links.filter((item) => item.href.startsWith('/blog/'))) {
        expect(slugs.has(link.href.split('/')[2] ?? '')).toBe(true);
      }
    }
  });
});
