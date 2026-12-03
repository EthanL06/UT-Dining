import { DEFAULT_STATUS_API_URL, STATUS_PAGE_URL } from '@ut-dining/core';
import { siteEnvironment } from './environment';

export const APP_STORE_ID = '6743042002';
export const APP_STORE_URL = `https://apps.apple.com/us/app/ut-dining/id${APP_STORE_ID}`;
export const GITHUB_URL = 'https://github.com/EthanL06/UT-Dining';
export const STATUS_URL = STATUS_PAGE_URL;
export const STATUS_API_URL = process.env.NEXT_PUBLIC_STATUS_API_URL ?? DEFAULT_STATUS_API_URL;
export const SITE_NAME = 'UT Dining';
export const SITE_TITLE = "UT Dining: Today's Menus, Hours & Nutrition at UT Austin";
export const SITE_DESCRIPTION =
  "Today's menus for J2, JCL, Kins and 50+ campus spots, with hours, nutrition and allergens.";

function siteUrl() {
  const explicit = process.env.WEBSITE_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel =
    siteEnvironment() === 'production'
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_BRANCH_URL;
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

export const SITE_URL = siteUrl();

export function asset(path: string) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
}

export function absoluteUrl(path: string) {
  return `${SITE_URL}${asset(path)}`;
}

export function ogImages() {
  return [{ url: absoluteUrl('/og.png'), width: 1200, height: 630, alt: OG_ALT }];
}

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;

export const OG_ALT = 'UT Dining: menus and hours for every place to eat at UT Austin';

export function pageMetadata({
  title,
  description,
  path,
  publishedTime,
}: {
  title?: string;
  description: string;
  path: string;
  publishedTime?: string;
}) {
  const url = absoluteUrl(path);
  const fullTitle = title ? `${title} · ${SITE_NAME}` : SITE_TITLE;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: url },
    openGraph: {
      ...(publishedTime
        ? { type: 'article' as const, publishedTime }
        : { type: 'website' as const }),
      siteName: SITE_NAME,
      locale: 'en_US',
      url,
      description,
      images: ogImages(),
      title: fullTitle,
    },
    twitter: {
      card: 'summary_large_image' as const,
      description,
      images: ogImages(),
      title: fullTitle,
    },
  };
}

export const PRESS = {
  outlet: 'The Daily Texan',
  headline: 'New app improves UT dining hall experience',
  date: '2025-04-17',
  url: 'https://thedailytexan.com/2025/04/17/new-app-improves-ut-dining-hall-experience/',
};
