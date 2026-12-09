import { notFound } from 'next/navigation';
import { PlaceDetails } from '@/components/PlaceDetails';
import { ShareShell } from '@/components/ShareShell';
import { SiteFooter } from '@/components/SiteFooter';
import { nearbyPlaces } from '@/lib/place-page';
import { getPlacePage, getPlacePages, placeMetadata } from '@/lib/place-pages';

export const dynamicParams = false;

const SHELL = '_';

type Props = { params: Promise<{ slug: string[] }> };

export const generateStaticParams = async () => [
  { slug: [SHELL] },
  ...(await getPlacePages()).map((page) => ({ slug: [page.slug] })),
];

export const generateMetadata = async ({ params }: Props) => {
  const [slug] = (await params).slug;
  const page = slug && slug !== SHELL ? await getPlacePage(slug) : undefined;
  return page ? placeMetadata(page) : {};
};

export default async function Page({ params }: Props) {
  const [slug] = (await params).slug;
  if (slug === SHELL) return <ShareShell footer={<SiteFooter />} />;
  const page = slug ? await getPlacePage(slug) : undefined;
  if (!page) notFound();
  return (
    <PlaceDetails
      page={page}
      nearby={nearbyPlaces(page, await getPlacePages())}
      footer={<SiteFooter />}
    />
  );
}
