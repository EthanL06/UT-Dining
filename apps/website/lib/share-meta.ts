import { type ShareLook, type ShareTarget, shareImageSlug, sharePath } from '@ut-dining/core';
import { formatDay, type ShareView } from '@/lib/share-data';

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

export type ShareMeta = { title: string; description: string; url: string; image: string };

export const shareMeta = (
  target: ShareTarget,
  view: ShareView,
  siteUrl: string,
  look: ShareLook,
): ShareMeta => {
  const path = sharePath(target);
  const origin = siteUrl.replace(/\/$/, '');
  const imagePath = shareImageSlug(path.split('/').filter(Boolean), look).join('/');
  return {
    title: shareTitle(view),
    description: shareDescription(view),
    url: `${origin}${path}`,
    image: `${origin}/og/${imagePath}`,
  };
};
