import type { Metadata } from 'next';
import Link from 'next/link';
import { AppRatingLine } from '@/components/AppRatingLine';
import { AppStoreButton } from '@/components/AppStoreButton';
import { HomeTips } from '@/components/HomeTips';
import { FeatureGrid } from '@/components/home/FeatureGrid';
import { PressBand } from '@/components/home/PressBand';
import { tileScreenshots } from '@/components/home/tiles';
import { JsonLd } from '@/components/JsonLd';
import { SiteFooter } from '@/components/SiteFooter';
import { LinkPill } from '@/components/ui/LinkPill';
import { getAppRating } from '@/lib/app-rating';
import { homeAnnouncement } from '@/lib/blog/announcement';
import { posts } from '@/lib/blog/posts';
import { getChangelog } from '@/lib/changelog';
import {
  APP_STORE_URL,
  absoluteUrl,
  GITHUB_URL,
  pageMetadata,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({ description: SITE_DESCRIPTION, path: '/' });

export default async function Home() {
  const announcement = homeAnnouncement(posts);
  const [[latest], rating] = await Promise.all([getChangelog(), getAppRating()]);
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: absoluteUrl('/'),
        logo: absoluteUrl('/icon-512.png'),
        sameAs: [APP_STORE_URL, GITHUB_URL],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: absoluteUrl('/'),
        description: SITE_DESCRIPTION,
        inLanguage: 'en-US',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'MobileApplication',
        '@id': `${SITE_URL}/#app`,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        url: absoluteUrl('/'),
        downloadUrl: APP_STORE_URL,
        installUrl: APP_STORE_URL,
        operatingSystem: 'iOS',
        applicationCategory: 'LifestyleApplication',
        ...(latest ? { softwareVersion: latest.version } : {}),
        image: absoluteUrl('/icon-512.png'),
        screenshot: tileScreenshots.map((src) => absoluteUrl(src)),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };

  return (
    <div className="min-h-screen">
      <JsonLd data={structuredData} />

      <main>
        <section className="mx-auto max-w-290 px-6 pt-16 pb-14 md:pt-18">
          <div className="mb-6.5">
            <LinkPill href={announcement.href} label={announcement.label}>
              <span className="truncate font-bold">{announcement.text}</span>
            </LinkPill>
          </div>
          <h1 className="text-accent-text mb-3 text-[15px] font-semibold">
            UT Austin Dining Menus &amp; Hours
          </h1>
          <p className="max-w-225 text-[clamp(44px,8vw,80px)] leading-[0.98] font-bold tracking-[-0.045em]">
            Hungry? Here's everything open on campus.
          </p>
          <div className="mt-7 flex flex-wrap items-end justify-between gap-6">
            <p className="text-muted max-w-120 text-[19px] leading-normal">
              Your companion for dining at UT Austin. Browse menus, check hours, and find your next
              meal.
            </p>
            <div className="flex flex-col items-start gap-2.5 md:items-end">
              <AppStoreButton />
              {rating && <AppRatingLine rating={rating} />}
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-290 scroll-mt-6 px-6">
          <h2 className="sr-only">Features</h2>
          <FeatureGrid />
        </section>

        <section className="mx-auto mt-4 grid max-w-290 grid-cols-1 gap-4 px-6 md:grid-cols-2">
          <div className="reveal bg-tile rounded-[28px] p-10">
            <h2 className="text-accent-text text-sm font-semibold">Why it exists</h2>
            <p className="mt-3 text-[22px] leading-[1.45] tracking-[-0.01em]">
              Figuring out where to eat on campus shouldn't be a chore. UT Dining gathers every
              spot, from dining halls to cafés and markets, into one simple app, built by students,
              for students.
            </p>
          </div>
          {latest && (
            <div className="reveal bg-tile flex flex-col justify-between gap-6 rounded-[28px] p-10">
              <div>
                <h2 className="text-accent-text text-sm font-semibold">
                  What's new in {latest.version}
                </h2>
                {latest.summary && (
                  <p className="mt-3 text-[22px] font-semibold tracking-[-0.01em]">
                    {latest.summary}
                  </p>
                )}
                <ul className="text-muted mt-3 space-y-1 text-[17px] leading-normal">
                  {latest.changes.slice(0, 4).map((change) => (
                    <li key={change.title}>{change.title}</li>
                  ))}
                </ul>
              </div>
              <Link
                href="/changelog/"
                className="hover:text-accent-text font-semibold transition-colors"
              >
                See the changelog
              </Link>
            </div>
          )}
        </section>

        <HomeTips />

        <section className="mx-auto mt-16 max-w-290 px-6 md:mt-20">
          <PressBand />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
