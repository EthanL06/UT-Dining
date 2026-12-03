import type { Tone } from '@/lib/blog/types';

export const toneClass: Record<Tone, string> = {
  accent: 'bg-accent text-white',
  plain: 'bg-tile text-ink',
  strong: 'bg-strong text-on-strong',
  soft: 'bg-accent-soft text-ink',
};

export const mutedToneClass: Record<Tone, string> = {
  accent: 'text-on-accent-muted',
  plain: 'text-muted',
  strong: 'text-on-strong-muted',
  soft: 'text-muted',
};
