import { parseShareLook } from '@ut-dining/core';
import { notFound } from 'next/navigation';
import { PlaceDetails } from '@/components/PlaceDetails';
import { SiteFooter } from '@/components/SiteFooter';
import { nearbyPlaces } from '@/lib/place-page';
import { getPlacePage, getPlacePages, placeMetadata } from '@/lib/place-pages';

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const pageFor = async (params: Props['params']) => {
  const { slug } = await params;
  return slug.length === 1 ? getPlacePage(slug[0]) : undefined;
};

export const generateMetadata = async ({ params, searchParams }: Props) => {
  const [page, search] = await Promise.all([pageFor(params), searchParams]);
  const look = parseShareLook(typeof search.look === 'string' ? search.look : null);
  return page ? placeMetadata(page, look) : {};
};

export default async function Page({ params }: Props) {
  const page = await pageFor(params);
  if (!page) notFound();
  return (
    <PlaceDetails
      page={page}
      nearby={nearbyPlaces(page, await getPlacePages())}
      footer={<SiteFooter />}
    />
  );
}
