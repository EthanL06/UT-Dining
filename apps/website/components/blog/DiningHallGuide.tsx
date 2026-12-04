import { slugify } from '@ut-dining/core';
import Link from 'next/link';
import {
  chartDays,
  type DiningHall,
  dayBars,
  formatClock,
  groupHalls,
  shortHallName,
} from '@/lib/blog/hours';
import type { HallNote } from '@/lib/blog/types';
import { placePath } from '@/lib/place-page';

function joinNames(names: string[]) {
  const short = names.map(shortHallName);
  return short.length > 1 ? `${short.slice(0, -1).join(', ')} and ${short.at(-1)}` : short[0];
}

function WeekChart({ hall }: { hall: DiningHall }) {
  return (
    <div className="grid gap-2.5">
      {chartDays().map((day) => {
        const bars = dayBars(hall.regular_service_hours?.[day.key]);
        return (
          <div
            key={day.key}
            className="text-muted grid grid-cols-[64px_1fr] items-center gap-2.5 text-[13px]"
          >
            <span className={day.today ? 'text-ink font-semibold' : ''}>
              {day.today ? 'Today' : `${day.label} ${day.date.split(' ')[1]}`}
            </span>
            <div className="bg-bg relative h-4 rounded-full">
              {bars.map((bar) => (
                <div
                  key={bar.left}
                  className="bg-accent absolute top-0 h-4 rounded-full"
                  style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                />
              ))}
            </div>
            {bars.length === 0 && <span className="sr-only">Closed</span>}
          </div>
        );
      })}
      <div className="text-muted flex justify-between pl-[74px] text-xs" aria-hidden>
        <span>7 AM</span>
        <span>Noon</span>
        <span>5 PM</span>
        <span>Midnight</span>
      </div>
    </div>
  );
}

export function DiningHallGuide({ halls, notes }: { halls: DiningHall[]; notes: HallNote[] }) {
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {notes.map((note) => (
          <Link
            key={note.name}
            href={placePath({ slug: slugify(note.name) })}
            className="press bg-tile hover:text-accent-text rounded-[22px] p-6 transition-colors"
          >
            <p className="text-muted text-[13px]">{note.where}</p>
            <p className="mt-1.5 text-[28px] font-bold tracking-tight">{note.short}</p>
          </Link>
        ))}
      </div>
      {groupHalls(halls).map((group) => (
        <section
          key={group.names.join()}
          className="bg-tile flex flex-wrap gap-10 rounded-[28px] p-7 md:p-9"
        >
          <div className="min-w-0 flex-[1_1_260px]">
            <h2 className="text-[30px] font-bold tracking-tight">{joinNames(group.names)}</h2>
            <dl className="mt-5 grid gap-2.5 text-[15px]">
              {(group.hall.meal_times ?? []).map((meal) => (
                <div
                  key={meal.name}
                  className="border-line flex justify-between gap-4 border-t pt-2.5"
                >
                  <dt>{meal.name}</dt>
                  <dd className="font-semibold">
                    {formatClock(meal.start_time)} to {formatClock(meal.end_time)}
                  </dd>
                </div>
              ))}
              {(group.hall.methods_of_payment ?? []).length > 0 && (
                <div className="border-line text-muted flex justify-between gap-4 border-t pt-2.5">
                  <dt>Pay with</dt>
                  <dd>{(group.hall.methods_of_payment ?? []).join(', ')}</dd>
                </div>
              )}
            </dl>
          </div>
          <div className="min-w-0 flex-[2_1_420px]">
            <WeekChart hall={group.hall} />
          </div>
        </section>
      ))}
    </div>
  );
}
