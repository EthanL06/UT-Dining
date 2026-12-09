import { PUBLIC_YEAR_CARDS, YEAR_IN_FOOD_YEAR } from '@ut-dining/core/year-in-food';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AppStoreButton } from '@/components/AppStoreButton';
import { SiteFooter } from '@/components/SiteFooter';
import { YearPoster } from '@/components/yearInFood/YearPoster';
import { yearFontClass } from '@/lib/year-fonts';
import { YEAR_STORY_PATH, yearCardPath, yearMetadata } from '@/lib/year-in-food';

const TITLE = `UT's ${YEAR_IN_FOOD_YEAR} in Food`;
const DESCRIPTION =
  '175,612 dishes at UT Austin dining halls in 2026, from the busiest hour of the week to the dishes served only once.';

export const metadata: Metadata = yearMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: YEAR_STORY_PATH,
  image: 'dishes',
});

export default function YearInFoodPage() {
  return (
    <div className={`min-h-screen ${yearFontClass}`}>
      <main className="mx-auto max-w-290 px-6 pt-12 pb-6">
        <h1 className="max-w-220 text-[clamp(40px,6vw,64px)] leading-none font-bold tracking-[-0.045em]">
          {TITLE}
        </h1>
        <p className="text-muted mt-4 text-[19px]">
          Every dining hall menu from Jan 1 to Dec 7, and when everyone checked them.
        </p>

        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {PUBLIC_YEAR_CARDS.map((card) => (
            <li key={card.id} className="reveal">
              <Link
                href={yearCardPath(card.id)}
                aria-label={card.shareTitle}
                className="press block overflow-hidden rounded-2xl"
              >
                <YearPoster card={card} />
              </Link>
            </li>
          ))}
        </ul>

        <section className="bg-accent mt-10 flex flex-wrap items-center justify-between gap-6 rounded-[28px] p-8 text-white md:p-11">
          <h2 className="max-w-140 text-[28px] leading-[1.1] font-bold tracking-tight md:text-[30px]">
            Watch it as a story in UT Dining and share any card.
          </h2>
          <AppStoreButton />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
