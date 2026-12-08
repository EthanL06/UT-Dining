import { toCentralTime } from '@ut-dining/core';
import { upcomingDays } from '@/lib/blog/dates';
import { type DiningHall, dayBars, shortHallName } from '@/lib/blog/hours';
import type { Cover, RankedItem } from '@/lib/blog/types';
import { Notification } from './Notification';

type DataCoverProps = {
  cover: Exclude<Cover, { kind: 'phone' | 'year' }>;
  halls: DiningHall[];
};

function Bars({ items }: { items: RankedItem[] }) {
  const max = Math.max(...items.map((item) => item.value));
  return (
    <div className="flex flex-col gap-2 text-[13px]">
      {items.map((item) => (
        <div key={item.name} className="flex items-center gap-2">
          <div
            className="bg-accent h-2.5 rounded-full"
            style={{ width: `${(item.value / max) * 100}%` }}
          />
          <span className="font-semibold whitespace-nowrap">
            {item.value} {item.unit}
          </span>
        </div>
      ))}
    </div>
  );
}

function Hours({ halls }: { halls: DiningHall[] }) {
  return (
    <div className="grid gap-2 text-xs select-none" aria-hidden>
      {halls.slice(0, 3).map((hall) => (
        <div key={hall.name} className="grid grid-cols-[38px_1fr] items-center gap-2">
          <span className="text-on-strong-muted">{shortHallName(hall.name)}</span>
          <div className="relative h-2.5 rounded-full bg-white/10">
            {dayBars(hall.regular_service_hours?.[toCentralTime().day]).map((bar) => (
              <div
                key={bar.left}
                className="absolute top-0 h-2.5 rounded-full bg-[#f08a3c]"
                style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="text-on-strong-muted flex justify-between pl-11.5 text-[11px]">
        <span>7 AM</span>
        <span>Midnight</span>
      </div>
    </div>
  );
}

function Dates() {
  return (
    <div
      className="-mr-7 flex gap-1 overflow-hidden mask-r-from-70% text-center select-none"
      aria-hidden
    >
      {upcomingDays(17, undefined, 2).map((day) => (
        <div key={day.key} className={`w-11 shrink-0 ${day.past ? 'opacity-35' : ''}`}>
          <div className="text-muted text-xs font-semibold">{day.letter}</div>
          <div
            className={`mx-auto mt-1.5 flex size-9.5 items-center justify-center rounded-full text-[17px] font-bold ${day.today ? 'bg-accent text-white' : ''}`}
          >
            {day.day}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DataCover({ cover, halls }: DataCoverProps) {
  switch (cover.kind) {
    case 'bars':
      return <Bars items={cover.items} />;
    case 'hours':
      return <Hours halls={halls} />;
    case 'dates':
      return <Dates />;
    case 'notification':
      return <Notification title={cover.title} body={cover.body} />;
    case 'code':
      return (
        <pre className="text-on-strong-muted overflow-hidden font-mono text-[12.5px] leading-relaxed">
          {cover.lines.join('\n')}
        </pre>
      );
  }
}
