import { ArrowUpRight } from 'lucide-react';
import { PRESS } from '@/lib/site';

export function PressPill() {
  return (
    <a
      href={PRESS.url}
      className="bg-tile group inline-flex max-w-full items-center gap-2 self-start rounded-full px-4.5 py-2.25 text-[15px]"
    >
      <span className="text-muted shrink-0">As seen in</span>
      <span className="shrink-0 font-bold">{PRESS.outlet}</span>
      <span className="text-muted group-hover:text-ink hidden truncate sm:inline">
        · {PRESS.headline}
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
