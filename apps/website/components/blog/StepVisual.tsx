import { ArrowUpRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Phone } from '@/components/Phone';
import { upcomingDays } from '@/lib/blog/dates';
import type { Visual } from '@/lib/blog/types';
import { Notification, SettingToggle } from './Notification';

const linkRowClass =
  'bg-bg hover:text-accent-text flex items-center justify-between rounded-2xl px-5 py-4 font-semibold';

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
