import type { ReactNode } from 'react';

const SURFACE = {
  bg: 'bg-bg',
  tile: 'bg-tile',
} as const;

const TONE = {
  accent: 'aria-pressed:bg-accent aria-pressed:text-white',
  ink: 'aria-pressed:bg-ink aria-pressed:text-bg',
} as const;

const SIZE = {
  sm: 'px-3 py-2 text-sm aria-pressed:font-semibold',
  md: 'h-9.5 px-3.5 aria-pressed:font-semibold',
  lg: 'shrink-0 px-4 py-2.5 font-semibold whitespace-nowrap',
} as const;

export function ToggleChip({
  pressed,
  onClick,
  tone = 'ink',
  surface = 'bg',
  size = 'md',
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  tone?: keyof typeof TONE;
  surface?: keyof typeof SURFACE;
  size?: keyof typeof SIZE;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`press rounded-full ${SURFACE[surface]} ${TONE[tone]} ${SIZE[size]}`}
    >
      {children}
    </button>
  );
}
