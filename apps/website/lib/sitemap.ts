import type { MetadataRoute } from 'next';

export type SitemapPage = { path: string; date: string | null };

export type SitemapInput = {
  today: string;
  changelogDate: string | null;
  postDates: { path: string; date: string }[];
  placePaths: string[];
  yearInFood: SitemapPage | null;
  privacyDate: string | null;
};

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export function policyDate(markdown: string): string | null {
  const match = markdown.match(/\*\*Last Updated:\*\*\s+([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
  if (!match) return null;
  const month = MONTHS.indexOf(match[1].toLowerCase());
  if (month < 0) return null;
  return `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[2].padStart(2, '0')}`;
}

const latest = (dates: (string | null)[]): string | null =>
  dates.reduce<string | null>(
    (best, date) => (date !== null && (best === null || date > best) ? date : best),
    null,
  );

export function sitemapPages(input: SitemapInput): SitemapPage[] {
  const newestPost = latest(input.postDates.map((post) => post.date));
  const daily = (path: string): SitemapPage => ({ path, date: input.today });
  return [
    { path: '/', date: latest([input.changelogDate, newestPost]) },
    daily('/menus/'),
    ...input.placePaths.map(daily),
    daily('/events/'),
    daily('/data/'),
    { path: '/changelog/', date: input.changelogDate },
    { path: '/blog/', date: newestPost },
    ...input.postDates,
    ...(input.yearInFood ? [input.yearInFood] : []),
    { path: '/privacy-policy/', date: input.privacyDate },
  ];
}

export function toSitemap(
  pages: SitemapPage[],
  absoluteUrl: (path: string) => string,
): MetadataRoute.Sitemap {
  return pages.map((page) => ({
    url: absoluteUrl(page.path),
    ...(page.date ? { lastModified: page.date } : {}),
  }));
}
