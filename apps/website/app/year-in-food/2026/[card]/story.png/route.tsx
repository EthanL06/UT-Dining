import { PUBLIC_YEAR_CARDS } from '@ut-dining/core/year-in-food';
import { yearImage } from '@/lib/year-image';
import { publicYearCard } from '@/lib/year-in-food';

export const dynamic = 'force-static';
export const dynamicParams = false;

export const generateStaticParams = () => PUBLIC_YEAR_CARDS.map((card) => ({ card: card.id }));

export async function GET(_request: Request, { params }: { params: Promise<{ card: string }> }) {
  const card = publicYearCard((await params).card);
  if (!card) return new Response('Not found', { status: 404 });
  return yearImage(card, 'story');
}
