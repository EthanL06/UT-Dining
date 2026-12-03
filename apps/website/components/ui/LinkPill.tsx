import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

type LinkPillProps = {
  href: string;
  label: string;
  external?: boolean;
  children: ReactNode;
};

const pillClass =
  'press bg-tile group inline-flex max-w-full items-center gap-2.5 self-start rounded-full py-1.5 pr-4 pl-1.5 text-[15px]';

export function LinkPill({ href, label, external, children }: LinkPillProps) {
  const content = (
    <>
      <span className="bg-accent-soft text-accent-text shrink-0 rounded-full px-2.5 py-1 text-[13px] font-semibold">
        {label}
      </span>
      {children}
      <ArrowUpRight
        size={15}
        strokeWidth={2}
        aria-hidden
        className="text-muted group-hover:text-ink shrink-0 transition-[translate,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
    </>
  );
  if (external) {
    return (
      <a href={href} className={pillClass}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={pillClass}>
      {content}
    </Link>
  );
}
