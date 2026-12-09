import type { Metadata } from 'next';
import { MenusApp } from '@/components/menus/MenusApp';
import { PlaceIndex } from '@/components/menus/PlaceIndex';
import { SiteFooter } from '@/components/SiteFooter';
import { getMenuPlaces, menuSource } from '@/lib/menus';
import { getPlacePages } from '@/lib/place-pages';
import { pageMetadata } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'UT Austin Dining Hall Menus Today',
  description:
    'Today’s menus at J2, JCL, Kins and every UT Austin dining hall, with hours, calories, macros and allergens for every food.',
  path: '/menus/',
});

export default async function MenusPage() {
  const source = menuSource();
  const [places, placePages] = await Promise.all([getMenuPlaces(source), getPlacePages()]);

  return (
    <div className="min-h-screen">
      <MenusApp places={places} source={source} />
      <PlaceIndex places={placePages} />
      <SiteFooter />
    </div>
  );
}
