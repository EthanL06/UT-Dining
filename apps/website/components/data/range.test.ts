import { describe, expect, it } from 'vitest';
import { pickDay, type Range, rangeHas } from './range';

const days = (from: string, to: string, anchor: string | null = null): Range => ({
  kind: 'days',
  from,
  to,
  anchor,
});

describe('pickDay', () => {
  it('starts a range from nothing', () => {
    expect(pickDay({ kind: 'none' }, '2026-12-03')).toEqual(
      days('2026-12-03', '2026-12-03', '2026-12-03'),
    );
  });

  it('ends a range on a later or earlier day', () => {
    const started = days('2026-12-03', '2026-12-03', '2026-12-03');
    expect(pickDay(started, '2026-12-07')).toEqual(days('2026-12-03', '2026-12-07'));
    expect(pickDay(started, '2026-11-30')).toEqual(days('2026-11-30', '2026-12-03'));
  });

  it('clears the selection when the only selected day is clicked again', () => {
    expect(pickDay(days('2026-12-03', '2026-12-03', '2026-12-03'), '2026-12-03')).toEqual({
      kind: 'none',
    });
    expect(pickDay(days('2026-12-03', '2026-12-03'), '2026-12-03')).toEqual({ kind: 'none' });
  });

  it('starts over when a finished range gets a new click', () => {
    expect(pickDay(days('2026-11-27', '2026-12-03'), '2026-12-01')).toEqual(
      days('2026-12-01', '2026-12-01', '2026-12-01'),
    );
  });
});

describe('rangeHas', () => {
  it('includes both ends and nothing when cleared', () => {
    expect(rangeHas(days('2026-12-01', '2026-12-03'), '2026-12-01')).toBe(true);
    expect(rangeHas(days('2026-12-01', '2026-12-03'), '2026-12-04')).toBe(false);
    expect(rangeHas({ kind: 'none' }, '2026-12-01')).toBe(false);
  });
});
