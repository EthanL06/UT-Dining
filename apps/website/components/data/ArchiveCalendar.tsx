'use client';

import { addDaysToKey, datesInRange, formatCentralDateKey, WEEKDAYS } from '@ut-dining/core';
import { useState } from 'react';
import { type Range, rangeHas, span } from './range';

type Props = {
  first: string;
  last: string;
  today: string;
  available: ReadonlySet<string> | null;
  partial: ReadonlySet<string>;
  range: Range;
  onPick: (date: string) => void;
};

const monthStart = (date: string) => `${date.slice(0, 7)}-01`;

const nextMonth = (start: string) => {
  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
};

const weekdayIndex = (date: string) =>
  WEEKDAYS.indexOf(
    formatCentralDateKey(date, { weekday: 'long' }).toLowerCase() as (typeof WEEKDAYS)[number],
  );

const HALF =
  'bg-[linear-gradient(135deg,#e7d9cc_50%,transparent_50%)] ring-1 ring-[#e7d9cc] ring-inset dark:bg-[linear-gradient(135deg,#4a3424_50%,transparent_50%)] dark:ring-[#4a3424]';
const HALF_PICKED =
  'ring-accent bg-[linear-gradient(135deg,var(--accent)_50%,transparent_50%)] ring-1 ring-inset';

type Month = { start: string; dates: string[] };

function years(first: string, last: string) {
  const list: { year: string; months: Month[] }[] = [];
  for (let start = monthStart(first); start <= last; start = nextMonth(start)) {
    const month = { start, dates: datesInRange(start, addDaysToKey(nextMonth(start), -1)) };
    const year = start.slice(0, 4);
    const current = list.at(-1);
    if (current?.year === year) current.months.push(month);
    else list.push({ year, months: [month] });
  }
  return list;
}

export function ArchiveCalendar({ first, last, today, available, partial, range, onPick }: Props) {
  const [hovered, setHovered] = useState<string | null>(null);
  const anchor = range.kind === 'days' ? range.anchor : null;
  const preview = anchor !== null && hovered !== null ? span(hovered, anchor) : null;
  return (
    <div className="flex flex-col gap-6" onPointerLeave={() => setHovered(null)}>
      {years(first, last).map((group) => (
        <section key={group.year} className="flex flex-col gap-3">
          <h3 className="text-lg font-bold">{group.year}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-4 gap-y-5">
            {group.months.map((month) => (
              <div key={month.start} className="flex flex-col gap-1.5">
                <span className="text-muted text-xs font-semibold">
                  {formatCentralDateKey(month.start, { month: 'short' })}
                </span>
                <div className="grid grid-cols-7 gap-0.5">
                  {month.dates.map((date) => {
                    const picked = rangeHas(range, date);
                    const previewed =
                      preview !== null && date >= preview.from && date <= preview.to;
                    const has = available?.has(date) ?? false;
                    const some = partial.has(date);
                    const isToday = date === today && available !== null;
                    const tone =
                      available === null
                        ? 'bg-line/70 animate-pulse'
                        : picked && has
                          ? some
                            ? HALF_PICKED
                            : 'bg-accent'
                          : previewed && has
                            ? some
                              ? `${HALF_PICKED} opacity-60`
                              : 'bg-accent/45'
                            : has
                              ? some
                                ? HALF
                                : 'bg-[#e7d9cc] dark:bg-[#4a3424]'
                              : 'ring-line ring-1 ring-inset';
                    const day = formatCentralDateKey(date, {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    });
                    const label = `${day}${isToday ? ', today' : ''}${some ? ', some places only' : ''}`;
                    return (
                      <button
                        key={date}
                        type="button"
                        disabled={!has}
                        title={label}
                        aria-label={label}
                        aria-pressed={picked}
                        onClick={() => onPick(date)}
                        onPointerEnter={() => setHovered(date)}
                        onFocus={() => setHovered(date)}
                        style={
                          date === month.start
                            ? { gridColumnStart: weekdayIndex(month.start) + 1 }
                            : undefined
                        }
                        className={`flex aspect-square items-center justify-center rounded-[3px] transition-[background-color,scale,opacity] duration-150 enabled:hover:scale-125 enabled:active:scale-95 ${tone}`}
                      >
                        {isToday && (
                          <span
                            aria-hidden
                            className={`animate-pop-in size-1.5 rounded-full transition-colors duration-150 ${picked && has ? 'bg-white' : 'bg-accent'}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
