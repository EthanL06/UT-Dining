import { upcomingDays } from '@/lib/blog/dates';
import { type DiningHall, dayBars, shortHallName } from '@/lib/blog/hours';
import type { Cover, RankedItem } from '@/lib/blog/types';

type DataCoverProps = {
  cover: Exclude<Cover, { kind: 'phone' }>;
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
    <div className="grid gap-2 text-xs" aria-hidden>
      {halls.slice(0, 3).map((hall) => (
        <div key={hall.name} className="grid grid-cols-[38px_1fr] items-center gap-2">
          <span className="text-on-strong-muted">{shortHallName(hall.name)}</span>
          <div className="relative h-2.5 rounded-full bg-white/10">
            {dayBars(hall.regular_service_hours?.wednesday).map((bar) => (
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
      className="grid max-w-xl grid-cols-5 gap-2 text-center text-[13px] sm:grid-cols-7 sm:gap-1.5 sm:text-xs"
      aria-hidden
    >
      {upcomingDays(7).map((day, index) => (
        <div
          key={day.key}
          className={`rounded-2xl py-2.5 ${index >= 5 ? 'hidden sm:block' : ''} ${day.today ? 'bg-accent text-white' : 'bg-tile text-ink'}`}
        >
          <div className={day.today ? '' : 'text-muted'}>{day.weekday}</div>
          <div className="text-[17px] font-bold">{day.day}</div>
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
    case 'code':
      return (
        <pre className="text-on-strong-muted overflow-hidden font-mono text-[12.5px] leading-relaxed">
          {cover.lines.join('\n')}
        </pre>
      );
  }
}
