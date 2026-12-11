import { describe, expect, it } from 'vitest';

import { parseServings, servingsLabel } from './servings';

describe('parseServings', () => {
  it('accepts partial servings', () => {
    expect(parseServings('0.5')).toEqual({ kind: 'set', quantity: 0.5 });
    expect(parseServings('1.5')).toEqual({ kind: 'set', quantity: 1.5 });
    expect(parseServings('.25')).toEqual({ kind: 'set', quantity: 0.25 });
    expect(parseServings('0,75')).toEqual({ kind: 'set', quantity: 0.75 });
  });

  it('rounds to two decimals and caps at 99', () => {
    expect(parseServings('0.333')).toEqual({ kind: 'set', quantity: 0.33 });
    expect(parseServings('250')).toEqual({ kind: 'set', quantity: 99 });
  });

  it('removes the food at zero', () => {
    expect(parseServings('0')).toEqual({ kind: 'remove' });
    expect(parseServings('0.001')).toEqual({ kind: 'remove' });
  });

  it('keeps the old amount when the entry is empty or not a number', () => {
    expect(parseServings('')).toEqual({ kind: 'keep' });
    expect(parseServings('.')).toEqual({ kind: 'keep' });
    expect(parseServings('1.2.3')).toEqual({ kind: 'keep' });
    expect(parseServings('-1')).toEqual({ kind: 'keep' });
  });
});

describe('servingsLabel', () => {
  it('reads naturally for one, partial and several servings', () => {
    expect(servingsLabel(1)).toBe('1 serving');
    expect(servingsLabel(0.5)).toBe('0.5 servings');
    expect(servingsLabel(2)).toBe('2 servings');
  });
});
