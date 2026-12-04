import { DEFAULT_SHARE_LOOK, type ShareLook, shareImageSlug, toCentralTime } from '@ut-dining/core';
import type { Metadata } from 'next';
import { cache } from 'react';
import {
  buildPlacePages,
  type PlacePage,
  type PlaceRow,
  placeDescription,
  placePath,
  placeTitle,
  type TodayMenuRow,
} from '@/lib/place-page';
import { rest } from '@/lib/share-data';
import { APP_STORE_ID, absoluteUrl, pageMetadata } from '@/lib/site';

const PLACE_SELECT =
  'id,name,colloquial_name,description,address,has_menus,force_close,regular_service_hours,meal_times,latitude,longitude,location_type(name)';

export const getPlacePages = cache(async (): Promise<PlacePage[]> => {
  const now = toCentralTime();
  const [rows, menus] = await Promise.all([
    rest<PlaceRow[]>(`location?select=${PLACE_SELECT}&order=display_order.asc`),
    rest<TodayMenuRow[]>(
      `menu?select=location_id,name,menu_category(title,food_item(name))&date=eq.${now.date}&order=id&menu_category.order=id`,
    ),
  ]);
  return buildPlacePages(rows ?? [], menus ?? [], now);
});

export const getPlacePage = async (slug: string): Promise<PlacePage | undefined> =>
  (await getPlacePages()).find((page) => page.slug === slug);

export const placeMetadata = (page: PlacePage, look: ShareLook = DEFAULT_SHARE_LOOK): Metadata => {
  const url = absoluteUrl(placePath(page));
  const title = placeTitle(page);
  const imagePath = shareImageSlug(placePath(page).split('/').filter(Boolean), look).join('/');
  const images = [{ url: absoluteUrl(`/og/${imagePath}`), width: 1200, height: 630, alt: title }];
  const base = pageMetadata({
    title,
    description: placeDescription(page),
    path: placePath(page),
  });
  return {
    ...base,
    openGraph: { ...base.openGraph, images },
    twitter: { ...base.twitter, images },
    itunes: { appId: APP_STORE_ID, appArgument: url },
  };
};
