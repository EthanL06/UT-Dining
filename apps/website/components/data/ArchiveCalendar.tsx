'use client';

import { addDaysToKey, datesInRange, formatCentralDateKey, WEEKDAYS } from '@ut-dining/core';
import { useState } from 'react';

type Props = {
  first: string;
  last: string;
  today: string;
  available: ReadonlySet<string> | null;
  from: string;
  to: string;
  anchor: string | null;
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

export function ArchiveCalendar({
  first,
  last,
  today,
  available,
  from,
  to,
  anchor,
  onPick,
}: Props) {
  const [hovered, setHovered] = useState<string | null>(null);
  const preview =
    anchor !== null && hovered !== null
      ? { from: hovered < anchor ? hovered : anchor, to: hovered < anchor ? anchor : hovered }
      : null;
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
                    const picked = date >= from && date <= to;
                    const previewed =
                      preview !== null && date >= preview.from && date <= preview.to;
                    const has =
                      available === null ? date >= first && date <= today : available.has(date);
                    const tone =
                      picked && has
                        ? 'bg-accent'
                        : previewed && has
                          ? 'bg-accent/45'
                          : has
                            ? 'bg-[#e7d9cc] dark:bg-[#4a3424]'
                            : 'ring-line ring-1 ring-inset';
                    return (
                      <button
                        key={date}
                        type="button"
                        disabled={!has}
                        title={formatCentralDateKey(date, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        aria-label={formatCentralDateKey(date, {
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        aria-pressed={picked}
                        onClick={() => onPick(date)}
                        onPointerEnter={() => setHovered(date)}
                        onFocus={() => setHovered(date)}
                        style={
                          date === month.start
                            ? { gridColumnStart: weekdayIndex(month.start) + 1 }
                            : undefined
                        }
                        className={`aspect-square rounded-[3px] transition-[background-color,scale] duration-150 enabled:hover:scale-125 ${tone} ${date === today ? 'outline-ink outline-2 outline-offset-1' : ''}`}
                      />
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
