import { ArrowUpRight, Check, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Phone } from '@/components/Phone';
import { upcomingDays } from '@/lib/blog/dates';
import type { RankedItem, Visual } from '@/lib/blog/types';
import { Notification, SettingToggle } from './Notification';

const linkRowClass =
  'bg-bg hover:text-accent-text flex items-center justify-between rounded-2xl px-5 py-4 font-semibold';

const sortOptions = ['Menu Order', 'Protein', 'Calories', 'Carbs'];

function SortMenu() {
  return (
    <div className="bg-bg w-full max-w-75 rounded-[22px] p-2.5 text-base" aria-hidden>
      <p className="text-muted px-3 pt-1.5 pb-2.5 text-[13px]">Sort by</p>
      <div className="bg-tile divide-line divide-y overflow-hidden rounded-[14px]">
        {sortOptions.map((option) => (
          <div
            key={option}
            className={`flex items-center justify-between px-4 py-3 ${option === 'Protein' ? 'font-semibold' : ''}`}
          >
            {option}
            {option === 'Protein' && (
              <Check size={18} strokeWidth={2.5} className="text-accent-text" />
            )}
          </div>
        ))}
        <div className="flex items-center justify-between px-4 py-3">
          More Nutrients
          <ChevronRight size={18} className="text-muted" />
        </div>
      </div>
      <div className="bg-tile divide-line mt-2 divide-y overflow-hidden rounded-[14px]">
        <div className="flex items-center justify-between px-4 py-3 font-semibold">
          High to Low
          <Check size={18} strokeWidth={2.5} className="text-accent-text" />
        </div>
        <div className="px-4 py-3">Low to High</div>
      </div>
    </div>
  );
}

function Ranked({
  caption,
  title,
  items,
}: {
  caption: string;
  title: string;
  items: RankedItem[];
}) {
  const max = Math.max(...items.map((item) => item.value));
  return (
    <figure className="w-full max-w-85">
      <figcaption className="text-muted text-[13px]">{caption}</figcaption>
      <p className="mt-2 mb-3 text-[22px] font-bold tracking-tight">{title}</p>
      <ol className="grid gap-2">
        {items.map((item) => (
          <li
            key={item.name}
            className="bg-bg grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 rounded-[14px] px-3.5 py-3"
          >
            <span className="font-semibold">{item.name}</span>
            <span className="text-accent-text font-bold">
              {item.value} {item.unit}
            </span>
            <div
              className="bg-accent col-span-2 h-1.5 rounded-full"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </li>
        ))}
      </ol>
    </figure>
  );
}

function DateStrip() {
  const days = upcomingDays(15);
  return (
    <div className="w-full max-w-110" aria-hidden>
      <div className="grid grid-cols-5 gap-1.5 text-center text-sm">
        {days.map((day) => (
          <div
            key={day.key}
            className={`rounded-xl py-2 ${day.today ? 'bg-accent text-white' : 'bg-bg'}`}
          >
            <div className={day.today ? 'text-xs' : 'text-muted text-xs'}>{day.weekday}</div>
            <div className="text-lg font-bold">{day.day}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StepVisual({ visual }: { visual: Visual }) {
  switch (visual.kind) {
    case 'phone':
      return <Phone src={visual.src} alt={visual.alt} className="w-60 shrink-0 md:w-65" />;
    case 'sortMenu':
      return <SortMenu />;
    case 'ranked':
      return <Ranked caption={visual.caption} title={visual.title} items={visual.items} />;
    case 'dateStrip':
      return <DateStrip />;
    case 'places':
      return (
        <ul className="divide-line grid w-full max-w-110 divide-y">
          {visual.items.map((item) => (
            <li key={item.name} className="py-3">
              <p className="font-semibold">{item.name}</p>
              <p className="text-muted text-[15px]">{item.note}</p>
            </li>
          ))}
        </ul>
      );
    case 'notification':
      return <Notification title={visual.title} body={visual.body} />;
    case 'toggle':
      return <SettingToggle title={visual.title} subtitle={visual.subtitle} />;
    case 'links':
      return (
        <div className="flex w-full max-w-95 flex-col gap-2.5">
          {visual.links.map((link) =>
            link.href.startsWith('/') ? (
              <Link key={link.href} href={link.href} className={linkRowClass}>
                {link.label}
                <ChevronRight size={18} strokeWidth={2} aria-hidden className="text-muted" />
              </Link>
            ) : (
              <a key={link.href} href={link.href} className={linkRowClass}>
                {link.label}
                <ArrowUpRight size={18} strokeWidth={2} aria-hidden className="text-muted" />
              </a>
            ),
          )}
        </div>
      );
    case 'code':
      return (
        <pre className="bg-strong text-on-strong-muted w-full rounded-2xl p-5 font-mono text-[13px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {visual.code}
        </pre>
      );
  }
}
