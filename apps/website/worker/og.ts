import { parseSharePath, type ShareTarget, sharePath } from '@ut-dining/core';
import { FALLBACK_SLUG } from '@/lib/share-targets';

const assetPath = (target: ShareTarget) => `/og${sharePath(target).replace(/\/$/, '')}`;

export const imageCandidates = (pathname: string): string[] => {
  const target = parseSharePath(pathname.replace(/^\/og/, ''));
  const fallback = `/og/${FALLBACK_SLUG.join('/')}`;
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
