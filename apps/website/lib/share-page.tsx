import { parseShareLook, parseSharePath, type ShareTarget } from '@ut-dining/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SharePage } from '@/components/SharePage';
import { SiteFooter } from '@/components/SiteFooter';
import { getShareView } from '@/lib/share-data';
import { shareMeta } from '@/lib/share-meta';
import { APP_STORE_ID, SITE_NAME, SITE_URL } from '@/lib/site';

type Kind = ShareTarget['kind'];
type Props = {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const targetFor = async (kind: Kind, params: Props['params']) => {
  const { slug } = await params;
  return parseSharePath(`/${kind}/${slug.join('/')}`);
};

export const shareMetadata = async (
  kind: Kind,
  { params, searchParams }: Props,
): Promise<Metadata> => {
  const target = await targetFor(kind, params);
  if (!target) return {};
  const [view, search] = await Promise.all([getShareView(target), searchParams]);
  const look = parseShareLook(typeof search.look === 'string' ? search.look : null);
  const { title, description, url, image } = shareMeta(target, view, SITE_URL, look);
  const images = [{ url: image, width: 1200, height: 630, alt: title }];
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
  return <SharePage view={view} footer={<SiteFooter />} />;
};

export type ShareRouteProps = Props;
