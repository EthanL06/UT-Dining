import { absoluteUrl, ORGANIZATION_ID, SITE_NAME, SITE_URL } from '@/lib/site';
import { postHref } from './posts';
import type { Post } from './types';

const BLOG_ID = `${SITE_URL}/blog/#blog`;

function coverImage(post: Post) {
  return absoluteUrl(post.cover.kind === 'phone' ? post.cover.src : '/og.png');
}

function postingSummary(post: Post) {
  const url = absoluteUrl(postHref(post));
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#post`,
    headline: post.title,
    description: post.description,
    url,
    datePublished: post.date,
    dateModified: post.date,
    image: coverImage(post),
    articleSection: post.category,
    inLanguage: 'en-US',
    author: { '@id': ORGANIZATION_ID },
    publisher: { '@id': ORGANIZATION_ID },
  };
}

const organization = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: SITE_NAME,
  url: absoluteUrl('/'),
  logo: absoluteUrl('/icon-512.png'),
};

export function blogStructuredData(posts: Post[]) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      {
        '@type': 'Blog',
        '@id': BLOG_ID,
        name: `${SITE_NAME} Blog`,
        url: absoluteUrl('/blog/'),
        inLanguage: 'en-US',
        publisher: { '@id': ORGANIZATION_ID },
        blogPost: posts.map(postingSummary),
      },
    ],
  };
}

export function postStructuredData(post: Post) {
  const url = absoluteUrl(postHref(post));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      { ...postingSummary(post), mainEntityOfPage: url, isPartOf: { '@id': BLOG_ID } },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blog/') },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
}
