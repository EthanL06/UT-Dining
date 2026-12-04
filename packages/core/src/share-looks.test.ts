import { describe, expect, it } from 'vitest';
import {
  parseShareLook,
  roundShareNumber,
  shareImageSlug,
  shareUrlWithLook,
  splitShareImageSlug,
} from './share-looks.ts';

const URL = 'https://utdining.app/dish/j2-dining/2026-12-04/lunch/baja-bowl/';

describe('shareUrlWithLook', () => {
  it('leaves the default orange link unchanged', () => {
    expect(shareUrlWithLook(URL, 'orange')).toBe(URL);
  });

  it('adds the chosen look as a query', () => {
    expect(shareUrlWithLook(URL, 'dark')).toBe(`${URL}?look=dark`);
    expect(shareUrlWithLook(`${URL}?a=1#top`, 'light')).toBe(`${URL}?a=1&look=light#top`);
  });
});

describe('parseShareLook', () => {
  it('falls back to orange for a missing or unknown look', () => {
    expect(parseShareLook(null)).toBe('orange');
    expect(parseShareLook('purple')).toBe('orange');
    expect(parseShareLook('light')).toBe('light');
  });
});

describe('share image slugs', () => {
  it('prefixes only the non-default looks and splits them back', () => {
    const path = ['menu', 'j2-dining', '2026-12-04', 'lunch'];
    expect(shareImageSlug(path, 'orange')).toEqual(path);
    expect(shareImageSlug(path, 'dark')).toEqual(['dark', ...path]);
    expect(splitShareImageSlug(['dark', ...path])).toEqual({ look: 'dark', path });
    expect(splitShareImageSlug(path)).toEqual({ look: 'orange', path });
    expect(splitShareImageSlug(['orange', ...path])).toEqual({
      look: 'orange',
      path: ['orange', ...path],
    });
  });
});

describe('roundShareNumber', () => {
  it('rounds the number and keeps its unit', () => {
    expect(roundShareNumber('12.6g')).toBe('13g');
    expect(roundShareNumber('450')).toBe('450');
    expect(roundShareNumber('n/a')).toBeNull();
    expect(roundShareNumber(null)).toBeNull();
  });
});
