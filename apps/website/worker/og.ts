import {
  parseSharePath,
  type ShareLook,
  type ShareTarget,
  shareImageSlug,
  sharePath,
  splitShareImageSlug,
} from '@ut-dining/core';
import { FALLBACK_SLUG } from '@/lib/share-targets';

const slugOf = (path: string) => path.split('/').filter(Boolean);

const imagePath = (slug: string[], look: ShareLook) =>
  `/og/${shareImageSlug(slug, look).join('/')}`;

export const imageCandidates = (pathname: string): string[] => {
  const { look, path } = splitShareImageSlug(slugOf(pathname.replace(/^\/og/, '')));
  const target = parseSharePath(`/${path.join('/')}`);
  const fallback = imagePath(FALLBACK_SLUG, look);
  const assetPath = (shareTarget: ShareTarget) => imagePath(slugOf(sharePath(shareTarget)), look);
  if (!target) return [fallback];
  const place: ShareTarget = { kind: 'place', location: target.location };
  switch (target.kind) {
    case 'place':
      return [assetPath(target), fallback];
    case 'menu':
      return [assetPath(target), assetPath(place), fallback];
    case 'dish':
      return [
        assetPath(target),
        assetPath({
          kind: 'menu',
          location: target.location,
          date: target.date,
          meal: target.meal,
        }),
        assetPath(place),
        fallback,
      ];
  }
};
