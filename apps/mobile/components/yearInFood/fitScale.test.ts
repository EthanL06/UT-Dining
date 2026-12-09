import { describe, expect, it } from 'vitest';
import { fitScale } from './fitScale';

describe('fitScale', () => {
  it('keeps full size when the card fits', () => {
    expect(fitScale(575, 540)).toBe(1);
  });

  it('shrinks a card that would run into the Share button', () => {
    expect(fitScale(575, 600)).toBeCloseTo(575 / 600);
  });

  it('keeps full size before the card is measured', () => {
    expect(fitScale(0, 600)).toBe(1);
  });
});
