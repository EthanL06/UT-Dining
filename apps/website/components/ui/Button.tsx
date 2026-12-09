import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const TONE = {
  accent: 'bg-accent text-white',
  strong: 'bg-strong text-on-strong hover:opacity-90',
  tile: 'bg-tile',
  bg: 'bg-bg',
  soft: 'bg-accent-soft text-accent-text',
} as const;

const SIZE = {
  sm: 'rounded-full px-3.5 py-2 font-semibold whitespace-nowrap',
  md: 'self-start rounded-full px-5 py-2.5 text-[16px] font-semibold',
  lg: 'inline-block rounded-2xl px-6 py-4 font-semibold',
  bar: 'flex h-10 items-center gap-1.5 rounded-full px-3.5',
  pill: 'flex h-10 items-center rounded-full px-4 font-semibold',
} as const;

export type ButtonTone = keyof typeof TONE;
export type ButtonSize = keyof typeof SIZE;

export const buttonClass = (tone: ButtonTone, size: ButtonSize, className?: string) =>
  ['press', TONE[tone], SIZE[size], className].filter(Boolean).join(' ');

type Look = { tone?: ButtonTone; size?: ButtonSize; className?: string };

export function ButtonLink({
  href,
  external = false,
  tone = 'accent',
  size = 'md',
  className,
  children,
}: Look & { href: string; external?: boolean; children: ReactNode }) {
  const classes = buttonClass(tone, size, className);
  if (external) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

export function Button({
  tone = 'accent',
  size = 'md',
  className,
  type = 'button',
  ...props
}: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClass(tone, size, className)} {...props} />;
}
