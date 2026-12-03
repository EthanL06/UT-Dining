'use client';

import { placeStatus, placeStatusText, type ZonedNow } from '@ut-dining/core';
import { Search, X } from 'lucide-react';
import { ToggleChip } from '@/components/ui/ToggleChip';
import type { Place } from '@/lib/menus';

type Props = {
  places: Place[];
  selectedId: string;
  now: ZonedNow;
  search: string;
  onSearch: (value: string) => void;
  onSelect: (placeId: string) => void;
};

const GROUPS = [
  { kind: 'dining-hall', title: 'Dining Halls' },
  { kind: 'other', title: 'Cafés and Markets' },
] as const;

function Status({ place, now }: { place: Place; now: ZonedNow }) {
  const status = placeStatus(place, now);
  const text = placeStatusText(status);
  return (
    <span className="text-muted text-[13px]">
      <span className={status.kind === 'open' ? 'text-accent-text font-semibold' : 'font-semibold'}>
        {text.label}
      </span>{' '}
      {text.detail}
    </span>
  );
}

export function PlaceList({ places, selectedId, now, search, onSearch, onSelect }: Props) {
  return (
    <aside className="flex w-full flex-col gap-3 lg:sticky lg:top-4 lg:w-64 lg:shrink-0">
      <label className="bg-tile text-muted focus-within:text-accent-text focus-within:ring-accent/25 flex h-11 items-center gap-2 rounded-2xl px-3.5 transition-[box-shadow,color] duration-200 focus-within:ring-2">
        <Search size={17} aria-hidden />
        <span className="sr-only">Search every menu</span>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search every menu"
          className="text-ink min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {search !== '' && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onSearch('')}
            className="hover:text-ink animate-pop-in"
          >
            <X size={16} aria-hidden />
          </button>
        )}
      </label>

      <nav
        aria-label="Places"
        className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:hidden [&::-webkit-scrollbar]:hidden"
      >
        {places.map((place) => (
          <ToggleChip
            key={place.id}
            surface="tile"
            size="lg"
            pressed={place.id === selectedId}
            onClick={() => onSelect(place.id)}
          >
            {place.shortName}
          </ToggleChip>
        ))}
      </nav>

      <nav aria-label="Places" className="hidden flex-col gap-3 lg:flex">
        {GROUPS.map((group) => {
          const list = places.filter((place) => place.kind === group.kind);
          if (list.length === 0) return null;
          return (
            <section key={group.kind} className="bg-tile rounded-[22px] p-2">
              <h2 className="text-muted mx-2.5 mt-2 mb-1.5 text-[13px] font-semibold">
                {group.title}
              </h2>
              {list.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  aria-current={place.id === selectedId ? 'true' : undefined}
                  onClick={() => onSelect(place.id)}
                  className="press hover:bg-bg aria-[current=true]:bg-bg flex w-full flex-col gap-0.5 rounded-2xl px-3 py-2.5 text-left"
                >
                  <span className="font-semibold">{place.name}</span>
                  <Status place={place} now={now} />
                </button>
              ))}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}

export { Status as PlaceStatusLine };
