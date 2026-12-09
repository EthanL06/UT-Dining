'use client';

import { Menu, Moon, Sun, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useIndicator } from '@/components/ui/useIndicator';
import { APP_STORE_URL, asset } from '@/lib/site';

const menuLinks = [
  { href: '/menus/', label: 'Menus' },
  { href: '/events/', label: 'Events' },
  { href: '/data/', label: 'Data' },
  { href: '/#features', label: 'Features' },
  { href: '/blog/', label: 'Blog' },
  { href: '/changelog/', label: 'Changelog' },
  { href: '/privacy-policy/', label: 'Privacy Policy' },
];

const navLinks = [
  { href: '/menus/', label: 'Menus', page: 'menus' },
  { href: '/events/', label: 'Events', page: 'events' },
  { href: '/data/', label: 'Data', page: 'data' },
  { href: '/blog/', label: 'Blog', page: 'blog' },
  { href: '/changelog/', label: 'Changelog', page: 'changelog' },
] as const;

type Page = (typeof navLinks)[number]['page'];

const widePages: readonly Page[] = ['menus'];

function pageFor(pathname: string): Page | undefined {
  const segment = pathname.split('/').find(Boolean);
  return navLinks.find((link) => link.page === segment)?.page;
}

export function SiteHeader() {
  const current = pageFor(usePathname());
  const wide = current !== undefined && widePages.includes(current);
  const pill = useIndicator<HTMLDivElement>('[aria-current="page"]', current);
  return (
    <header
      className={`ease-spring relative mx-auto flex h-18 items-center justify-between gap-3 px-6 transition-[max-width] duration-750 motion-reduce:transition-none ${wide ? 'max-w-360' : 'max-w-290'}`}
    >
      <Link
        href="/"
        aria-label="UT Dining home"
        className="flex shrink-0 items-center gap-2.5 text-lg font-bold whitespace-nowrap"
      >
        <Image
          src={asset('/app-icon.svg')}
          alt=""
          width={32}
          height={32}
          className="size-8 rounded-[9px]"
        />
        <span className="sr-only sm:not-sr-only">UT Dining</span>
      </Link>
      <nav className="bg-tile flex items-center gap-1 rounded-full p-1.5 text-[15px]">
        <button
          type="button"
          data-theme-toggle
          aria-label="Dark mode"
          aria-pressed="false"
          className="press text-muted hover:text-ink theme-swap hidden size-9 rounded-full sm:grid"
        >
          <Moon size={18} strokeWidth={2} aria-hidden className="theme-icon-light" />
          <Sun size={18} strokeWidth={2} aria-hidden className="theme-icon-dark" />
        </button>
        <div ref={pill.ref} className="relative hidden items-center gap-1 sm:flex">
          {pill.shown && (
            <span
              aria-hidden
              style={pill.style}
              className="bg-accent-soft ease-spring pointer-events-none absolute top-0 left-0 rounded-full transition-[translate,width] duration-500"
            />
          )}
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current === link.page ? 'page' : undefined}
              className={`press hover:text-accent-text aria-[current=page]:text-accent-text relative rounded-full px-3.5 py-2 aria-[current=page]:font-semibold ${pill.shown ? '' : 'aria-[current=page]:bg-accent-soft'}`}
            >
              {link.label}
            </Link>
          ))}
        </div>
        <a
          href={APP_STORE_URL}
          className="press bg-accent rounded-full px-3.5 py-2 font-semibold whitespace-nowrap text-white hover:opacity-90"
        >
          Download
        </a>
        <details data-menu className="group sm:hidden">
          <summary
            aria-label="Menu"
            className="press text-muted hover:text-ink grid size-9 cursor-pointer list-none place-items-center rounded-full [&::-webkit-details-marker]:hidden"
          >
            <Menu
              size={20}
              strokeWidth={2}
              aria-hidden
              className="ease-spring col-start-1 row-start-1 transition-[rotate,scale,opacity] duration-400 group-open:scale-50 group-open:rotate-90 group-open:opacity-0"
            />
            <X
              size={20}
              strokeWidth={2}
              aria-hidden
              className="ease-spring col-start-1 row-start-1 scale-50 -rotate-90 opacity-0 transition-[rotate,scale,opacity] duration-400 group-open:scale-100 group-open:rotate-0 group-open:opacity-100"
            />
          </summary>
          <div className="border-line bg-tile group-open:animate-pop-in absolute inset-x-6 top-full z-20 mt-1 flex origin-top-right flex-col rounded-3xl border p-2 shadow-xl">
            {menuLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="hover:bg-bg rounded-2xl px-4 py-3 text-base font-semibold transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <button
              type="button"
              data-theme-toggle
              aria-pressed="false"
              className="hover:bg-bg flex items-center justify-between rounded-2xl px-4 py-3 text-left text-base font-semibold"
            >
              <span className="theme-icon-light">Dark mode</span>
              <span className="theme-icon-dark">Light mode</span>
              <Moon size={18} strokeWidth={2} aria-hidden className="theme-icon-light text-muted" />
              <Sun size={18} strokeWidth={2} aria-hidden className="theme-icon-dark text-muted" />
            </button>
          </div>
        </details>
      </nav>
    </header>
  );
}
