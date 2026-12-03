'use client';

import { type MenuDay, rowsFromMenuDay, toCsv, toJson } from '@ut-dining/core';
import { CalendarDays, Check, Download, LayoutList, UtensilsCrossed } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Segmented } from '@/components/ui/Segmented';
import type { Place } from '@/lib/menus';
import { type DownloadFormat, downloadText, FORMAT_OPTIONS } from './format';
import { usePopover } from './usePopover';

type Scope = 'meal' | 'place' | 'day';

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
  const [format, setFormat] = useState<DownloadFormat>('csv');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(timer);
  }, [saved]);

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
    setSaved(true);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label="Download this menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="press bg-tile aria-expanded:bg-ink aria-expanded:text-bg flex size-11 items-center justify-center rounded-full"
      >
        {saved ? (
          <Check
            key="saved"
            size={18}
            strokeWidth={2.5}
            className="text-accent-text animate-pop-in"
            aria-hidden
          />
        ) : (
          <Download key="download" size={18} aria-hidden />
        )}
      </button>
      <span role="status" className="sr-only">
        {saved ? 'Downloaded' : ''}
      </span>
      {open && (
        <div
          role="dialog"
          aria-label="Download"
          className="bg-tile animate-pop-in absolute top-full right-0 z-30 mt-2.5 flex w-[min(380px,calc(100vw-48px))] origin-top-right flex-col gap-1 rounded-3xl p-2.5 shadow-xl"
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
                className="press aria-pressed:bg-accent-soft flex w-full items-center gap-3 rounded-2xl p-2.5 text-left disabled:opacity-40"
              >
                <span
                  className={`flex size-9.5 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${selected ? 'bg-accent text-white' : 'bg-bg'}`}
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
            <Segmented
              legend="Format"
              options={FORMAT_OPTIONS}
              value={format}
              onChange={setFormat}
            />
            <button
              type="button"
              disabled={!chosen}
              onClick={save}
              className="press bg-accent flex h-10.5 flex-1 items-center justify-center rounded-full font-semibold text-white disabled:opacity-40"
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
