import type { ShareMeta } from '@/lib/share-meta';

const SITE_NAME = 'UT Dining';
const APP_STORE_ID = '6743042002';

export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const fullTitle = (meta: ShareMeta): string => `${meta.title} · ${SITE_NAME}`;

export const metaTags = (meta: ShareMeta): string => {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const url = escapeHtml(meta.url);
  const image = escapeHtml(meta.image);
  const alt = escapeHtml(meta.title);
  return [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta name="apple-itunes-app" content="app-id=${APP_STORE_ID}, app-argument=${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${alt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
  ].join('');
};

export const REPLACED_TAGS = [
  'meta[name="description"]',
  'link[rel="canonical"]',
  'meta[name="apple-itunes-app"]',
  'meta[property^="og:"]',
  'meta[name^="twitter:"]',
].join(', ');
