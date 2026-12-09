import Link from 'next/link';
import type { ReactNode } from 'react';
import { JsonLd } from '@/components/JsonLd';
import { GetTheApp, MenuBody, menusHref } from '@/components/SharePage';
import { HoursText } from '@/components/ui/HoursText';
import { type PlacePage, placeDay, placePath, placeStructuredData } from '@/lib/place-page';
import { absoluteUrl } from '@/lib/site';

const Row = ({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) => (
  <div className="flex items-center justify-between gap-4 px-4 py-3">
    <span className={strong ? 'text-[16px] font-semibold' : 'text-[16px]'}>{label}</span>
    <span className="text-muted text-right text-[15px]">{value}</span>
  </div>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3">
    <h2 className="text-[22px] font-bold tracking-[-0.01em]">{title}</h2>
    {children}
  </section>
);

const TodayMenu = ({ page }: { page: PlacePage }) => {
  if (page.meals.length === 0) {
    return (
      <p className="bg-tile text-muted rounded-[22px] px-4 py-3.5 text-[16px]">
        UT hasn't posted a menu here for this day.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {page.meals.map((meal) => (
        <section key={meal.name} className="flex flex-col gap-3">
          <h3 className="text-accent-text text-[15px] font-semibold tracking-wide uppercase">
            {meal.name}
          </h3>
          <MenuBody categories={meal.categories} heading="h3" />
        </section>
      ))}
    </div>
  );
};

export function PlaceDetails({
  page,
  nearby,
  footer,
}: {
  page: PlacePage;
  nearby: PlacePage[];
  footer: ReactNode;
}) {
  const url = absoluteUrl(placePath(page));
  const menuUrl = absoluteUrl(menusHref(page));
  const crumbs = [
    { name: 'UT Dining', url: absoluteUrl('/') },
    { name: 'Menus', url: absoluteUrl('/menus/') },
    { name: page.name, url },
  ];
  return (
    <div className="min-h-screen">
      <JsonLd data={placeStructuredData(page, url, menuUrl, crumbs)} />
      <main className="mx-auto flex max-w-xl flex-col gap-8 px-6 pt-8 pb-16">
        <div className="flex flex-col gap-3">
          <div>
            <nav aria-label="Breadcrumb" className="text-muted text-sm">
              <Link href="/menus/" className="hover:text-accent-text">
                Menus
              </Link>{' '}
              / {page.name}
            </nav>
            <h1 className="mt-1 text-[34px] leading-tight font-bold tracking-[-0.02em]">
              {page.name}
            </h1>
            <p className="text-muted mt-1 text-[15px]">{placeDay(page)}</p>
          </div>
          {page.description && (
            <p className="text-muted text-[16px] leading-relaxed whitespace-pre-line">
              {page.description}
            </p>
          )}
        </div>

        <div className="bg-tile divide-line divide-y rounded-[22px]">
          <Row label="Today" value={<HoursText hours={page.todayHours} stacked />} strong />
          {page.address && <Row label="Address" value={page.address} />}
        </div>

        {page.hasMenus && (
          <Section title="Today's Menu">
            <TodayMenu page={page} />
            <Link
              href={menusHref(page)}
              className="press bg-accent self-start rounded-full px-5 py-2.5 text-[16px] font-semibold text-white"
            >
              See Nutrition and Allergens
            </Link>
          </Section>
        )}

        <Section title="Hours">
          <div className="bg-tile divide-line divide-y rounded-[22px]">
            {page.week.map((day) => (
              <Row
                key={day.day}
                label={day.label}
                value={<HoursText hours={day.hours} stacked />}
                strong={day.today}
              />
            ))}
          </div>
        </Section>

        {page.mealTimes.length > 0 && (
          <Section title="Meal Times">
            <div className="bg-tile divide-line divide-y rounded-[22px]">
              {page.mealTimes.map((meal) => (
                <Row key={meal.name} label={meal.name} value={meal.hours} />
              ))}
            </div>
          </Section>
        )}

        {nearby.length > 0 && (
          <Section title="Nearby">
            <ul className="bg-tile divide-line divide-y rounded-[22px]">
              {nearby.map((place) => (
                <li key={place.slug} className="flex flex-col px-4 py-3">
                  <Link
                    href={placePath(place)}
                    className="hover:text-accent-text self-start text-[16px] font-semibold"
                  >
                    {place.name}
                  </Link>
                  <span className="text-muted text-[14px]">
                    Today: <HoursText hours={place.todayHours} />
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <GetTheApp />
      </main>
      {footer}
    </div>
  );
}
