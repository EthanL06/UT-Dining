import { parseSharePath, type ShareTarget, sharePath } from '@ut-dining/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SharePage } from '@/components/SharePage';
import { formatDay, getShareView, type ShareView } from '@/lib/share-data';
import { APP_STORE_ID, absoluteUrl, SITE_NAME } from '@/lib/site';

type Kind = ShareTarget['kind'];
type Props = { params: Promise<{ slug: string[] }> };

const targetFor = async (kind: Kind, params: Props['params']) => {
  const { slug } = await params;
  return parseSharePath(`/${kind}/${slug.join('/')}`);
};

export const shareTitle = (view: ShareView): string => {
  switch (view.kind) {
    case 'dish':
      return `${view.dish.name} at ${view.place.name}`;
    case 'menu':
      return `${view.place.name} ${view.meal.toLowerCase()} menu, ${formatDay(view.date)}`;
    case 'place':
      return view.place.name;
    case 'missing':
      return 'Not found';
  }
};

export const shareDescription = (view: ShareView): string => {
  switch (view.kind) {
    case 'dish':
      return `${view.meal} · ${formatDay(view.date)}. ${[
        view.dish.calories ? `${view.dish.calories} cal` : null,
        view.dish.protein ? `${view.dish.protein} protein` : null,
        ...view.dish.tags,
      ]
        .filter(Boolean)
        .join(' · ')}`;
    case 'menu':
      return view.categories
        .flatMap((category) => category.dishes.slice(0, 1))
        .slice(0, 6)
        .join(', ');
    case 'place':
      return `Today: ${view.place.todayHours}`;
    case 'missing':
      return 'Menus and hours for every place to eat at UT Austin.';
  }
};

export const shareMetadata = async (kind: Kind, params: Props['params']): Promise<Metadata> => {
  const target = await targetFor(kind, params);
  if (!target) return {};
  const view = await getShareView(target);
  const path = sharePath(target);
  const url = absoluteUrl(path);
  const title = shareTitle(view);
  const description = shareDescription(view);
  const images = [{ url: absoluteUrl(`/og${path}`), width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: url },
    itunes: { appId: APP_STORE_ID, appArgument: url },
    openGraph: { type: 'website', siteName: SITE_NAME, url, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
};

export const ShareRoute = async ({ kind, params }: { kind: Kind; params: Props['params'] }) => {
  const target = await targetFor(kind, params);
  if (!target) notFound();
  const view = await getShareView(target);
  if (view.kind === 'missing') notFound();
  return <SharePage view={view} />;
};

export type ShareRouteProps = Props;
