import type { Metadata } from 'next';
import { DataDownloads } from '@/components/data/DataDownloads';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { getMenuPlaces, menuSource } from '@/lib/menus';
import { pageMetadata } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'Menu Data',
  description:
    'Download every UT Austin dining hall menu since July 2025 as CSV or JSON, with nutrition and allergens.',
  path: '/data/',
});

export default async function DataPage() {
  const places = await getMenuPlaces(menuSource());

  return (
    <div className="min-h-screen">
      <SiteHeader current="data" />
      <main className="mx-auto flex max-w-290 flex-col gap-6 px-6 pt-10">
        <h1 className="text-[clamp(40px,6vw,64px)] leading-none font-bold tracking-[-0.04em]">
          Every menu since
          <br />
          July 2025
        </h1>
        <DataDownloads places={places} />
        <p className="text-muted text-[13px]">
          From UT's public menus, updated twice a day. Not for allergy decisions; check with dining
          staff.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
