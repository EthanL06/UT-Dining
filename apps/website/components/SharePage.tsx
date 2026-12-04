import { placeShareTarget, sharePath } from '@ut-dining/core';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppStoreButton } from '@/components/AppStoreButton';
import { HoursText } from '@/components/ui/HoursText';
import {
  type Dish,
  formatDay,
  type MenuCategory,
  type Place,
  type ShareView,
} from '@/lib/share-data';

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="bg-tile flex-1 rounded-[22px] px-4 py-3">
    <div className="text-muted text-[13px]">{label}</div>
    <div className="text-[22px] font-bold">{value}</div>
  </div>
);

const DishBody = ({ dish }: { dish: Dish }) => (
  <div className="flex flex-col gap-2">
    <div className="bg-tile rounded-[22px] px-4 py-3.5">
      <div className="text-muted text-[13px]">
        Calories{dish.servingSize ? ` · ${dish.servingSize}` : ''}
      </div>
      <div className="text-[40px] leading-tight font-bold">{dish.calories ?? 'N/A'}</div>
    </div>
    <div className="flex gap-2">
      <Tile label="Protein" value={dish.protein ?? 'N/A'} />
      <Tile label="Carbs" value={dish.carbs ?? 'N/A'} />
      <Tile label="Fat" value={dish.fat ?? 'N/A'} />
    </div>
    {dish.tags.length > 0 && (
      <div className="mt-2 flex flex-wrap gap-2">
        {dish.tags.map((tag) => (
          <span key={tag} className="bg-tile rounded-full px-3 py-1.5 text-[15px]">
            {tag}
          </span>
        ))}
      </div>
    )}
  </div>
);

export const MenuBody = ({
  categories,
  heading: Heading = 'h2',
}: {
  categories: MenuCategory[];
  heading?: 'h2' | 'h3';
}) => (
  <div className="flex flex-col gap-6">
    {categories.map((category) => (
      <section key={category.title}>
        <Heading className="mb-2 text-[20px] font-bold">{category.title}</Heading>
        <ul className="bg-tile divide-line divide-y rounded-[22px]">
          {category.dishes.map((dish) => (
            <li key={dish} className="px-4 py-3 text-[16px]">
              {dish}
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
);

const PlaceBody = ({ place, note }: { place: Place; note: string | null }) => (
  <div className="flex flex-col gap-3">
    {note && <p className="bg-accent-soft rounded-[18px] px-4 py-3 text-[15px]">{note}</p>}
    <div className="bg-tile divide-line divide-y rounded-[22px]">
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <span className="text-[16px]">Today</span>
        <span className="text-muted text-right text-[15px]">
          <HoursText hours={place.todayHours} stacked />
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <span className="text-[16px]">Address</span>
        <span className="text-muted text-right text-[15px]">{place.address}</span>
      </div>
    </div>
  </div>
);

export const GetTheApp = () => (
  <div className="border-line mt-4 flex flex-col items-start gap-3 border-t pt-6">
    <p className="text-[17px] font-semibold">Every UT menu, on your phone</p>
    <AppStoreButton />
  </div>
);

export const menusHref = (place: Pick<Place, 'slug'>, date?: string, meal?: string) => {
  const params = new URLSearchParams({ place: place.slug });
  if (date) params.set('date', date);
  if (meal) params.set('meal', meal);
  return `/menus/?${params}`;
};

const fullMenuLink = (view: Exclude<ShareView, { kind: 'missing' }>) => {
  switch (view.kind) {
    case 'dish':
    case 'menu':
      return {
        href: menusHref(view.place, view.date, view.meal),
        label: `See the full ${view.meal.toLowerCase()} menu`,
      };
    case 'place':
      return view.place.hasMenus
        ? { href: menusHref(view.place), label: "See today's menu" }
        : null;
  }
};

const heading = (view: Exclude<ShareView, { kind: 'missing' }>) => {
  switch (view.kind) {
    case 'dish':
      return {
        title: view.dish.name,
        subtitle: [view.place.name, view.meal, formatDay(view.date)].join(' · '),
      };
    case 'menu':
      return { title: view.place.name, subtitle: `${view.meal} · ${formatDay(view.date)}` };
    case 'place':
      return { title: view.place.name, subtitle: view.place.openNow ? 'Open now' : 'Closed now' };
  }
};

export function SharePage({
  view,
  footer,
}: {
  view: Exclude<ShareView, { kind: 'missing' }>;
  footer: ReactNode;
}) {
  const { title, subtitle } = heading(view);
  const menuLink = fullMenuLink(view);
  return (
    <div className="min-h-screen">
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-6 pt-8 pb-16">
        <div>
          <p className="text-muted text-[15px]">{subtitle}</p>
          <h1 className="mt-1 text-[34px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
        </div>
        {view.kind === 'dish' && <DishBody dish={view.dish} />}
        {view.kind === 'menu' && <MenuBody categories={view.categories} />}
        {view.kind === 'place' && <PlaceBody place={view.place} note={view.note} />}
        {menuLink && (
          <Link
            href={menuLink.href}
            className="press bg-accent self-start rounded-full px-5 py-2.5 text-[16px] font-semibold text-white"
          >
            {menuLink.label}
          </Link>
        )}
        {view.kind !== 'place' && (
          <Link
            href={sharePath(placeShareTarget(view.place.name))}
            className="text-accent-text text-[16px] font-semibold"
          >
            {view.place.name} hours and menus
          </Link>
        )}
        <GetTheApp />
      </main>
      {footer}
    </div>
  );
}
