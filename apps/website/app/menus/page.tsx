import type { Metadata } from 'next';
import { JsonLd } from '@/components/JsonLd';
import { MenusApp } from '@/components/menus/MenusApp';
import { PlaceIndex } from '@/components/menus/PlaceIndex';
import { SiteFooter } from '@/components/SiteFooter';
import { getMenuPlaces, menuSource } from '@/lib/menus';
import { menusStructuredData, placePath } from '@/lib/place-page';
import { getPlacePages } from '@/lib/place-pages';
import { absoluteUrl, pageMetadata } from '@/lib/site';

export const revalidate = 300;

const TITLE = 'UT Austin Dining Hall Menus Today';
const DESCRIPTION =
  'Today’s menus at J2, JCL, Kins and every UT Austin dining hall, with hours, calories, macros and allergens for every food.';

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: '/menus/',
});

export default async function MenusPage() {
  const source = menuSource();
  const [places, placePages] = await Promise.all([getMenuPlaces(source), getPlacePages()]);

  return (
    <div className="min-h-screen">
      {placePages.length > 0 && (
        <JsonLd
          data={menusStructuredData(
            placePages,
            absoluteUrl('/menus/'),
            TITLE,
            DESCRIPTION,
            (page) => absoluteUrl(placePath(page)),
          )}
        />
      )}
      <h1 className="text-muted mx-auto max-w-360 px-6 pb-4 text-[15px] font-semibold">{TITLE}</h1>
      <MenusApp places={places} source={source} />
      <PlaceIndex places={placePages} />
      <SiteFooter />
    </div>
  );
}
