'use client';

import { formatCentralDateKey } from '@ut-dining/core';
import { useEffect, useRef } from 'react';
import { useIndicator } from '@/components/ui/useIndicator';

type Props = {
  dates: string[];
  today: string;
  selected: string;
  withMenu: ReadonlySet<string> | null;
  onSelect: (date: string) => void;
};

export function DayStrip({ dates, today, selected, withMenu, onSelect }: Props) {
  const strip = useRef<HTMLFieldSetElement>(null);
  const marker = useIndicator('[aria-pressed="true"]', selected, strip);

  useEffect(() => {
    const box = strip.current;
    if (dates.length === 0) return;
    const button = box?.querySelector<HTMLElement>(`[data-date="${selected}"]`);
    if (!box || !button) return;
    box.scrollTo({
      left:
        box.scrollLeft +
        button.getBoundingClientRect().left -
        box.getBoundingClientRect().left -
        box.clientWidth / 2 +
        button.clientWidth / 2,
      behavior: 'smooth',
    });
  }, [selected, dates.length]);

  return (
    <fieldset
      ref={marker.ref}
      className="bg-tile relative flex min-w-0 gap-1 overflow-x-auto rounded-[22px] p-2 [&::-webkit-scrollbar]:hidden"
    >
      <legend className="sr-only">Day</legend>
      {marker.shown && (
        <span
          aria-hidden
          style={marker.style}
          className="bg-accent ease-spring pointer-events-none absolute top-0 left-0 rounded-2xl transition-[translate,width] duration-500"
        />
      )}
      {dates.map((date) => {
        const isSelected = date === selected;
        const hasMenu = withMenu === null || withMenu.has(date);
        const tone = isSelected
          ? `text-white ${marker.shown ? '' : 'bg-accent'}`
          : hasMenu
            ? date < today
              ? 'text-muted hover:bg-bg'
              : 'hover:bg-bg'
            : 'text-muted/50 hover:bg-bg';
        return (
          <button
            key={date}
            type="button"
            data-date={date}
            aria-pressed={isSelected}
            aria-label={formatCentralDateKey(date, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
            onClick={() => onSelect(date)}
            className={`press relative flex h-16 min-w-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl ${tone}`}
          >
            <span className="text-xs opacity-80">
              {date === today ? 'Today' : formatCentralDateKey(date, { weekday: 'narrow' })}
            </span>
            <span className="text-lg font-semibold">
              {formatCentralDateKey(date, { day: 'numeric' })}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
