import type { MetadataRoute } from 'next';
import { postHref, posts } from '@/lib/blog/posts';
import { getChangelog } from '@/lib/changelog';
import { placePath } from '@/lib/place-page';
import { getPlacePages } from '@/lib/place-pages';
import { absoluteUrl } from '@/lib/site';
import { YEAR_STORY_PATH, yearInFoodLive } from '@/lib/year-in-food';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [[latest], places] = await Promise.all([getChangelog(), getPlacePages()]);
  const changelogDate = latest?.release_date ? new Date(latest.release_date) : undefined;
  return [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/menus/'), changeFrequency: 'daily', priority: 0.9 },
    ...places.map((place) => ({
      url: absoluteUrl(placePath(place)),
      changeFrequency: 'daily' as const,
      priority: place.kind === 'dining-hall' ? 0.8 : 0.5,
    })),
    { url: absoluteUrl('/events/'), changeFrequency: 'daily', priority: 0.7 },
    { url: absoluteUrl('/data/'), changeFrequency: 'weekly', priority: 0.5 },
    {
      url: absoluteUrl('/changelog/'),
      lastModified: changelogDate,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    { url: absoluteUrl('/blog/'), changeFrequency: 'weekly', priority: 0.8 },
    ...posts.map((post) => ({
      url: absoluteUrl(postHref(post)),
      lastModified: new Date(`${post.date}T12:00:00Z`),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...(yearInFoodLive()
      ? [{ url: absoluteUrl(YEAR_STORY_PATH), changeFrequency: 'yearly' as const, priority: 0.6 }]
      : []),
    {
      url: absoluteUrl('/privacy-policy/'),
      lastModified: new Date('2025-07-27'),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];
}
