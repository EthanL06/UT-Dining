import { PUBLIC_YEAR_CARDS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppStoreButton } from '@/components/AppStoreButton';
import { SiteFooter } from '@/components/SiteFooter';
import { YearPoster } from '@/components/yearInFood/YearPoster';
import { asset } from '@/lib/site';
import { yearFontClass } from '@/lib/year-fonts';
import {
  publicYearCard,
  YEAR_STORY_PATH,
  yearCardPath,
  yearImagePath,
  yearMetadata,
} from '@/lib/year-in-food';

export const dynamicParams = false;

type Params = { params: Promise<{ card: string }> };

export function generateStaticParams() {
  return PUBLIC_YEAR_CARDS.map((card) => ({ card: card.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const card = publicYearCard((await params).card);
  if (!card) return {};
  return yearMetadata({
    title: card.shareTitle,
    description: card.shareText,
    path: yearCardPath(card.id),
    image: card.id,
  });
}

const pillClass = 'press inline-flex h-14 items-center rounded-full px-6 font-semibold';

export default async function YearCardPage({ params }: Params) {
  const card = publicYearCard((await params).card);
  if (!card) notFound();

  return (
    <div className={`min-h-screen ${yearFontClass}`}>
      <main className="mx-auto grid max-w-290 items-center gap-10 px-6 pt-12 pb-6 md:grid-cols-[minmax(0,360px)_1fr]">
        <div className="mx-auto w-full max-w-90 overflow-hidden rounded-3xl">
          <YearPoster card={card} />
        </div>
        <div>
          <Link href={YEAR_STORY_PATH} className="text-muted hover:text-accent-text text-sm">
            {YEAR_IN_FOOD_YEAR} in Food
          </Link>
          <h1 className="mt-3.5 text-[clamp(32px,5vw,52px)] leading-none font-bold tracking-[-0.04em]">
            {card.shareTitle}
          </h1>
          <p className="text-muted mt-4 text-[19px]">{card.shareText}</p>
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            <a
              href={asset(yearImagePath(card.id, 'story'))}
              download={`ut-dining-${YEAR_IN_FOOD_YEAR}-${card.id}.png`}
              className={`${pillClass} bg-accent text-white hover:opacity-90`}
            >
              Download for Your Story
            </a>
            <Link href={YEAR_STORY_PATH} className={`${pillClass} bg-tile hover:text-accent-text`}>
              See the Whole Year
            </Link>
            <AppStoreButton />
          </div>
          <p className="text-muted mt-8 max-w-120 text-sm">{card.source}</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
