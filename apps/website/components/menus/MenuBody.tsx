'use client';

import type { MenuFood, MenuPaneView, MenuSection, SearchHit } from '@ut-dining/core';
import { CalendarX2, Heart, SearchX } from 'lucide-react';
import type { Place } from '@/lib/menus';
import { FoodBadges } from './FoodBadges';
import { macroLine } from './format';

type FoodRowProps = {
  food: MenuFood;
  selected: boolean;
  favorite: boolean;
  detail?: string;
  onOpen: () => void;
};

function FoodRow({ food, selected, favorite, detail, onOpen }: FoodRowProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onOpen}
      className="border-line/70 hover:bg-bg/60 aria-pressed:bg-accent-soft flex w-full items-center gap-2.5 border-b px-4 py-3 text-left transition-[background-color,box-shadow] duration-200 last:border-b-0 aria-pressed:shadow-[inset_3px_0_0_var(--accent)]"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.75">
        <span className="flex items-center gap-1.5 font-medium">
          {food.name}
          {favorite && (
            <Heart size={13} className="fill-accent text-accent shrink-0" aria-label="Favorite" />
          )}
        </span>
        <span className="text-muted text-[13px]">{detail ?? macroLine(food.nutrition)}</span>
      </span>
      <FoodBadges flags={food.flags} />
    </button>
  );
}

function Sections({
  sections,
  selectedFoodId,
  favorites,
  onOpen,
}: {
  sections: MenuSection[];
  selectedFoodId: string | null;
  favorites: ReadonlySet<string>;
  onOpen: (food: MenuFood) => void;
}) {
  return (
    <div className="columns-[330px] gap-4">
      {sections.map((section) => (
        <section key={section.title} className="mb-5 break-inside-avoid">
          <h2 className="mx-1.5 mb-2.5 text-xl font-bold">{section.title}</h2>
          <div className="bg-tile overflow-hidden rounded-[22px]">
            {section.foods.map((food) => (
              <FoodRow
                key={food.id}
                food={food}
                selected={food.id === selectedFoodId}
                favorite={favorites.has(food.name)}
                onOpen={() => onOpen(food)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const SKELETON = [62, 48, 74, 55, 40];

export function MenuSkeleton() {
  return (
    <div aria-busy="true" className="columns-[330px] gap-4">
      <span className="sr-only">Loading menu</span>
      {[0, 1, 2, 3].map((section) => (
        <div key={section} className="mb-5 break-inside-avoid">
          <div className="bg-line/70 mx-1.5 mb-3.5 h-5 w-40 animate-pulse rounded-lg" />
          <div className="bg-tile overflow-hidden rounded-[22px]">
            {SKELETON.map((width) => (
              <div
                key={width}
                className="border-line/70 flex flex-col gap-2 border-b px-4 py-3.5 last:border-b-0"
              >
                <span
                  className="bg-line/70 block h-3.5 animate-pulse rounded-md"
                  style={{ width: `${width}%` }}
                />
                <span className="bg-bg block h-3 rounded-md" style={{ width: `${width - 18}%` }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Message({
  icon,
  title,
  body,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="bg-tile flex flex-col items-center gap-3 rounded-[28px] px-8 py-16 text-center">
      <span className="text-muted/60">{icon}</span>
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="text-muted max-w-sm">{body}</p>
      {children && <div className="mt-1 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

const pill = 'press h-10 rounded-full px-4 font-semibold flex items-center';

type BodyProps = {
  view: MenuPaneView;
  dayText: string;
  places: Place[];
  isToday: boolean;
  selectedFoodId: string | null;
  favorites: ReadonlySet<string>;
  onOpen: (food: MenuFood) => void;
  onPlace: (placeId: string) => void;
  onToday: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function MenuBody(props: BodyProps) {
  const { view } = props;
  switch (view.kind) {
    case 'loading':
      return <MenuSkeleton />;
    case 'error':
      return (
        <Message
          icon={<CalendarX2 size={56} strokeWidth={1.5} aria-hidden />}
          title="We couldn't get this menu"
          body="Check your connection and try again."
        >
          <button type="button" onClick={props.onRetry} className={`bg-accent text-white ${pill}`}>
            Try Again
          </button>
        </Message>
      );
    case 'no-menu': {
      const others = props.places.filter((place) => view.placesWithMenus.includes(place.id));
      return (
        <Message
          icon={<CalendarX2 size={56} strokeWidth={1.5} aria-hidden />}
          title={`No menu on ${props.dayText}`}
          body="UT hasn't posted a menu here for this day."
        >
          {!props.isToday && (
            <button
              type="button"
              onClick={props.onToday}
              className={`bg-accent text-white ${pill}`}
            >
              Back to Today
            </button>
          )}
          {others.slice(0, 2).map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => props.onPlace(place.id)}
              className={`bg-bg ${pill}`}
            >
              See {place.shortName}
            </button>
          ))}
        </Message>
      );
    }
    case 'no-matches':
      return (
        <Message
          icon={<SearchX size={56} strokeWidth={1.5} aria-hidden />}
          title="Nothing matches"
          body={`Your filters hide all ${view.hidden} foods on this menu.`}
        >
          <button
            type="button"
            onClick={props.onClearFilters}
            className={`bg-accent text-white ${pill}`}
          >
            Clear Filters
          </button>
        </Message>
      );
    case 'ready':
      return (
        <Sections
          sections={view.sections}
          selectedFoodId={props.selectedFoodId}
          favorites={props.favorites}
          onOpen={props.onOpen}
        />
      );
  }
}

type SearchProps = {
  hits: SearchHit[] | null;
  query: string;
  places: Place[];
  selectedFoodId: string | null;
  favorites: ReadonlySet<string>;
  onOpen: (hit: SearchHit) => void;
};

export function SearchResults({
  hits,
  query,
  places,
  selectedFoodId,
  favorites,
  onOpen,
}: SearchProps) {
  if (hits === null) return <MenuSkeleton />;
  if (hits.length === 0) {
    return (
      <Message
        icon={<SearchX size={56} strokeWidth={1.5} aria-hidden />}
        title={`No "${query}" on this day`}
        body="Try another word, or pick another day."
      />
    );
  }
  const names = new Map(places.map((place) => [place.id, place.shortName]));
  return (
    <div className="bg-tile overflow-hidden rounded-[22px]">
      {hits.map((hit) => (
        <FoodRow
          key={`${hit.placeId}-${hit.meal}-${hit.food.id}`}
          food={hit.food}
          selected={hit.food.id === selectedFoodId}
          favorite={favorites.has(hit.food.name)}
          detail={`${names.get(hit.placeId) ?? ''} · ${hit.meal} · ${macroLine(hit.food.nutrition)}`}
          onOpen={() => onOpen(hit)}
        />
      ))}
    </div>
  );
}
