import { describe, expect, it } from 'vitest';
import { imageCandidates } from './og';

describe('imageCandidates', () => {
  it('falls back from a dish to its menu, its place and the generic card', () => {
    expect(imageCandidates('/og/dish/j2-dining/2026-12-20/lunch/baja-bowl/')).toEqual([
      '/og/dish/j2-dining/2026-12-20/lunch/baja-bowl',
      '/og/menu/j2-dining/2026-12-20/lunch',
      '/og/place/j2-dining',
      '/og/place/ut-dining',
    ]);
  });

  it('uses the generic card for a path that is not a share link', () => {
    expect(imageCandidates('/og/nope')).toEqual(['/og/place/ut-dining']);
  });
});

describe('imageCandidates with a look', () => {
  it('keeps the chosen look through every fallback', () => {
    expect(imageCandidates('/og/dark/menu/j2-dining/2026-12-20/lunch')).toEqual([
      '/og/dark/menu/j2-dining/2026-12-20/lunch',
      '/og/dark/place/j2-dining',
      '/og/dark/place/ut-dining',
    ]);
  });

  it('uses the light generic card for a light path that is not a share link', () => {
    expect(imageCandidates('/og/light/nope')).toEqual(['/og/light/place/ut-dining']);
  });
});
