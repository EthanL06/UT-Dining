import { ArrowUpRight } from 'lucide-react';
import { PRESS } from '@/lib/site';

export function PressPill() {
  return (
    <a
      href={PRESS.url}
      className="bg-tile group inline-flex max-w-full items-center gap-2.5 self-start rounded-full py-1.5 pr-4 pl-1.5 text-[15px]"
    >
      <span className="bg-accent-soft text-accent-text shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold">
        As seen in
      </span>
      <span className="shrink-0 font-bold">{PRESS.outlet}</span>
      <span className="text-muted group-hover:text-ink hidden truncate sm:inline">
        {PRESS.headline}
      </span>
      <ArrowUpRight
        size={15}
        strokeWidth={2}
        aria-hidden
        className="text-muted group-hover:text-ink shrink-0"
      />
    </a>
  );
}
