import { toCentralTime } from '@ut-dining/core';
import type { MetadataRoute } from 'next';
import policy from '@/content/privacy-policy.md';
import { getPost, postHref, posts } from '@/lib/blog/posts';
import { getChangelog } from '@/lib/changelog';
import { placePath } from '@/lib/place-page';
import { getPlacePages } from '@/lib/place-pages';
import { absoluteUrl } from '@/lib/site';
import { policyDate, sitemapPages, toSitemap } from '@/lib/sitemap';
import { YEAR_POST_SLUG, YEAR_STORY_PATH, yearInFoodLive } from '@/lib/year-in-food';

export const dynamic = 'force-static';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [[latest], places] = await Promise.all([getChangelog(), getPlacePages()]);
  const yearPost = yearInFoodLive() ? getPost(YEAR_POST_SLUG) : undefined;
  const pages = sitemapPages({
    today: toCentralTime().date,
    changelogDate: latest?.release_date?.slice(0, 10) ?? null,
    postDates: posts.map((post) => ({ path: postHref(post), date: post.date })),
    placePaths: places.map(placePath),
    yearInFood: yearPost ? { path: YEAR_STORY_PATH, date: yearPost.date } : null,
    privacyDate: policyDate(policy),
  });
  return toSitemap(pages, absoluteUrl);
}
