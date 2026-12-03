'use client';

import { addDaysToKey, datesInRange, formatCentralDateKey, WEEKDAYS } from '@ut-dining/core';

type Props = {
  first: string;
  last: string;
  today: string;
  available: ReadonlySet<string> | null;
  partial: ReadonlySet<string>;
  from: string;
  to: string;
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
  partial,
  from,
  to,
  onPick,
}: Props) {
  return (
    <div className="flex flex-col gap-6">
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
                    const has = available?.has(date) ?? false;
                    const some = partial.has(date);
                    const tone =
                      available === null
                        ? 'bg-line/70 animate-pulse'
                        : picked && has
                          ? some
                            ? 'ring-accent bg-[linear-gradient(135deg,var(--accent)_50%,transparent_50%)] ring-1 ring-inset'
                            : 'bg-accent'
                          : has
                            ? some
                              ? 'bg-[linear-gradient(135deg,#e7d9cc_50%,transparent_50%)] ring-1 ring-[#e7d9cc] ring-inset dark:bg-[linear-gradient(135deg,#4a3424_50%,transparent_50%)] dark:ring-[#4a3424]'
                              : 'bg-[#e7d9cc] dark:bg-[#4a3424]'
                            : 'ring-line ring-1 ring-inset';
                    const day = formatCentralDateKey(date, {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    });
                    return (
                      <button
                        key={date}
                        type="button"
                        disabled={!has}
                        title={some ? `${day}, some places only` : day}
                        aria-label={`${day}${date === today && available !== null ? ', today' : ''}${some ? ', some places only' : ''}`}
                        aria-pressed={picked}
                        onClick={() => onPick(date)}
                        style={
                          date === month.start
                            ? { gridColumnStart: weekdayIndex(month.start) + 1 }
                            : undefined
                        }
                        className={`relative flex aspect-square items-center justify-center rounded-[3px] ${tone}`}
                      >
                        {date === today && available !== null && (
                          <span
                            aria-hidden
                            className={`size-1.5 rounded-full ${picked && has ? 'bg-white' : 'bg-accent'}`}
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
