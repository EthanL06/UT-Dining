import type { ButtonHTMLAttributes } from 'react';

const TONE = {
  bg: 'bg-bg',
  tile: 'bg-tile',
  accent: 'bg-accent text-white',
} as const;

const SIZE = { md: 'size-10', lg: 'size-11' } as const;

export function IconButton({
  label,
  tone = 'bg',
  size = 'md',
  className,
  type = 'button',
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  label: string;
  tone?: keyof typeof TONE;
  size?: keyof typeof SIZE;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={[
        'press flex items-center justify-center rounded-full',
        TONE[tone],
        SIZE[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
