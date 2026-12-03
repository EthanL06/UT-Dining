import { shareImage } from '@/lib/og-card';

export const revalidate = 300;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return shareImage(slug);
}
