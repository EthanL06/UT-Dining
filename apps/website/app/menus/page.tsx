import type { Metadata } from 'next';
import { MenusApp } from '@/components/menus/MenusApp';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getMenuPlaces, menuSource } from '@/lib/menus';
import { pageMetadata } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'Menus',
  description:
    'Today’s menus at every UT Austin dining hall, with calories, macros and allergens for every food.',
  path: '/menus/',
});

export default async function MenusPage() {
  const source = menuSource();
  const places = await getMenuPlaces(source);

  return (
    <div className="min-h-screen">
      <SiteHeader current="menus" wide />
      <MenusApp places={places} source={source} />
      <SiteFooter />
    </div>
  );
}
