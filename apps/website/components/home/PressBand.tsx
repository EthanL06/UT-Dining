import { ArrowUpRight } from 'lucide-react';
import { PRESS } from '@/lib/site';

export function PressBand() {
  return (
    <a
      href={PRESS.url}
      className="bg-tile group mb-4 flex flex-col gap-5 rounded-[28px] p-6 md:flex-row md:items-center md:justify-between md:gap-8 md:px-10 md:py-9"
    >
      <span className="flex flex-col gap-2.5">
        <span className="text-accent-text text-sm font-semibold">As seen in {PRESS.outlet}</span>
        <span className="text-[clamp(24px,3.2vw,36px)] leading-[1.1] font-bold tracking-[-0.03em]">
          “{PRESS.headline}”
        </span>
      </span>
      <span className="group-hover:text-accent-text inline-flex shrink-0 items-center gap-2 font-semibold">
        Read the story
        <ArrowUpRight size={16} strokeWidth={2} aria-hidden />
      </span>
    </a>
  );
}
