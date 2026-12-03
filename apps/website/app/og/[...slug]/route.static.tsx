import { shareImage } from '@/lib/og-card';
import { prebuiltShareSlugs } from '@/lib/share-targets';

export const dynamic = 'force-static';
export const dynamicParams = false;

export const generateStaticParams = async () =>
  (await prebuiltShareSlugs()).map((slug) => ({ slug }));

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return shareImage(slug);
}
