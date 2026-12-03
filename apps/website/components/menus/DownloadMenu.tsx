'use client';

import { type MenuDay, rowsFromMenuDay, toCsv, toJson } from '@ut-dining/core';
import { CalendarDays, Download, LayoutList, UtensilsCrossed } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Place } from '@/lib/menus';
import { downloadText } from './format';
import { usePopover } from './usePopover';

type Scope = 'meal' | 'place' | 'day';
type Format = 'csv' | 'json';

type Props = {
  day: MenuDay | null;
  place: Place;
  meal: string | null;
  places: Place[];
  dayText: string;
};

export function DownloadMenu({ day, place, meal, places, dayText }: Props) {
  const { open, setOpen, box } = usePopover();
  const [scope, setScope] = useState<Scope>('meal');
  const [format, setFormat] = useState<Format>('csv');

  const hasPlaceMenu = day !== null && (day.places[place.id]?.length ?? 0) > 0;
  const scopes = [
    {
      id: 'meal' as const,
      title: meal ? `${meal} at ${place.shortName}` : `${place.shortName}`,
      sub: dayText,
      icon: UtensilsCrossed,
      ready: hasPlaceMenu && meal !== null,
    },
    {
      id: 'place' as const,
      title: `All of ${place.shortName}`,
      sub: `Every meal · ${dayText}`,
      icon: LayoutList,
      ready: hasPlaceMenu,
    },
    {
      id: 'day' as const,
      title: 'Every place',
      sub: `${Object.keys(day?.places ?? {}).length} places · ${dayText}`,
      icon: CalendarDays,
      ready: day !== null && Object.keys(day.places).length > 0,
    },
  ];
  const chosen =
    scopes.find((entry) => entry.id === scope && entry.ready) ??
    scopes.find((entry) => entry.ready);

  const save = () => {
    if (!day || !chosen) return;
    const names = Object.fromEntries(places.map((entry) => [entry.id, entry.name]));
    const rows = rowsFromMenuDay(day, names, {
      placeIds: chosen.id === 'day' ? undefined : [place.id],
      meal: chosen.id === 'meal' && meal ? meal : undefined,
    });
    const parts = [
      'ut-dining',
      day.date,
      chosen.id === 'day' ? 'all' : place.slug,
      chosen.id === 'meal' && meal ? meal.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '',
    ];
    const name = parts.filter(Boolean).join('-');
    if (format === 'csv') downloadText(toCsv(rows), `${name}.csv`, 'text/csv');
    else downloadText(toJson(rows), `${name}.json`, 'application/json');
    setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label="Download this menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="bg-tile aria-expanded:bg-ink aria-expanded:text-bg flex size-11 items-center justify-center rounded-full"
      >
        <Download size={18} aria-hidden />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Download"
          className="bg-tile absolute top-full right-0 z-30 mt-2.5 flex w-[min(380px,calc(100vw-48px))] flex-col gap-1 rounded-3xl p-2.5 shadow-xl"
        >
          {scopes.map((entry) => {
            const Icon = entry.icon;
            const selected = chosen?.id === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                disabled={!entry.ready}
                aria-pressed={selected}
                onClick={() => setScope(entry.id)}
                className="aria-pressed:bg-accent-soft flex w-full items-center gap-3 rounded-2xl p-2.5 text-left disabled:opacity-40"
              >
                <span
                  className={`flex size-9.5 shrink-0 items-center justify-center rounded-xl ${selected ? 'bg-accent text-white' : 'bg-bg'}`}
                >
                  <Icon size={18} aria-hidden />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{entry.title}</span>
                  <span className="text-muted text-[13px]">{entry.sub}</span>
                </span>
              </button>
            );
          })}
          <div className="flex items-center gap-2 px-1.5 pt-2 pb-1.5">
            <fieldset className="bg-bg flex rounded-full p-0.75">
              <legend className="sr-only">Format</legend>
              {(['csv', 'json'] as const).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={format === entry}
                  onClick={() => setFormat(entry)}
                  className="aria-pressed:bg-tile rounded-full px-4 py-2 uppercase aria-pressed:font-semibold aria-pressed:shadow-sm"
                >
                  {entry}
                </button>
              ))}
            </fieldset>
            <button
              type="button"
              disabled={!chosen}
              onClick={save}
              className="bg-accent flex h-10.5 flex-1 items-center justify-center rounded-full font-semibold text-white disabled:opacity-40"
            >
              Download
            </button>
          </div>
          <Link
            href="/data/"
            className="text-muted flex justify-between px-3 pt-2 pb-1.5 text-[13px]"
          >
            <span>Every day since July 2025</span>
            <span className="text-accent-text font-semibold">Data Page</span>
          </Link>
        </div>
      )}
    </div>
  );
}
