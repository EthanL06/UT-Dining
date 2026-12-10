import { describe, expect, it } from 'vitest';
import { policyDate, sitemapPages, toSitemap } from './sitemap';

const input = {
  today: '2026-12-10',
  changelogDate: '2026-12-09',
  postDates: [
    { path: '/blog/a/', date: '2026-11-20' },
    { path: '/blog/b/', date: '2026-12-01' },
  ],
  placePaths: ['/place/j2-dining/'],
  yearInFood: null,
  privacyDate: '2026-12-09',
};

describe('policyDate', () => {
  it('reads the Last Updated line', () => {
    expect(policyDate('# Policy\n\n**Last Updated:** December 9, 2026\n')).toBe('2026-12-09');
  });

  it('returns null without one', () => {
    expect(policyDate('# Policy')).toBeNull();
    expect(policyDate('**Last Updated:** Smarch 9, 2026')).toBeNull();
  });
});

describe('sitemapPages', () => {
  it('dates every page', () => {
    const pages = sitemapPages(input);
    expect(pages.every((page) => page.date !== null)).toBe(true);
    expect(Object.fromEntries(pages.map((page) => [page.path, page.date]))).toEqual({
      '/': '2026-12-09',
      '/menus/': '2026-12-10',
      '/place/j2-dining/': '2026-12-10',
      '/events/': '2026-12-10',
      '/data/': '2026-12-10',
      '/changelog/': '2026-12-09',
      '/blog/': '2026-12-01',
      '/blog/a/': '2026-11-20',
      '/blog/b/': '2026-12-01',
      '/privacy-policy/': '2026-12-09',
    });
  });

  it('lists the Year in Food story when it is live', () => {
    const pages = sitemapPages({
      ...input,
      yearInFood: { path: '/year-in-food/2026/', date: '2026-12-09' },
    });
    expect(pages).toContainEqual({ path: '/year-in-food/2026/', date: '2026-12-09' });
  });
});

describe('toSitemap', () => {
  it('leaves out priority, change frequency and missing dates', () => {
    expect(
      toSitemap(
        [
          { path: '/', date: '2026-12-09' },
          { path: '/changelog/', date: null },
        ],
        (path) => `https://utdining.app${path}`,
      ),
    ).toEqual([
      { url: 'https://utdining.app/', lastModified: '2026-12-09' },
      { url: 'https://utdining.app/changelog/' },
    ]);
  });
});
