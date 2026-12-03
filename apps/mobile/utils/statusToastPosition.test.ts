import { describe, expect, it } from 'vitest';
import { STATUS_TOAST_GAP, statusToastBottom, TAB_BAR_HEIGHT } from './statusToastPosition';

const base = { windowHeight: 852, safeAreaBottom: 34 };

describe('statusToastBottom', () => {
  it('sits above the tab bar when there is no meal strip', () => {
    expect(statusToastBottom({ ...base, accessory: { kind: 'none' } })).toBe(
      34 + TAB_BAR_HEIGHT + STATUS_TOAST_GAP,
    );
  });

  it('sits just above the meal strip above the full tab bar', () => {
    expect(statusToastBottom({ ...base, accessory: { kind: 'shown', top: 700 } })).toBe(
      852 - 700 + STATUS_TOAST_GAP,
    );
  });

  it('drops down with the meal strip when the tab bar shrinks on scroll', () => {
    expect(statusToastBottom({ ...base, accessory: { kind: 'shown', top: 778 } })).toBe(
      852 - 778 + STATUS_TOAST_GAP,
    );
  });

  it('falls back to the tab bar while the strip is still being placed', () => {
    expect(statusToastBottom({ ...base, accessory: { kind: 'measuring' } })).toBe(108);
    expect(statusToastBottom({ ...base, accessory: { kind: 'shown', top: 0 } })).toBe(108);
    expect(statusToastBottom({ ...base, accessory: { kind: 'shown', top: 900 } })).toBe(108);
  });
});
