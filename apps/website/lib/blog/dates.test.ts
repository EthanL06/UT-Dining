import { describe, expect, it } from 'vitest';
import { formatPostDate, upcomingDays } from './dates';

describe('upcomingDays', () => {
  it('starts on the Central date, even late at night', () => {
    const days = upcomingDays(3, new Date('2026-12-03T05:30:00Z'));
    expect(days.map((day) => day.key)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
    expect(days[0]).toMatchObject({ weekday: 'Wed', day: '2', today: true });
    expect(days[1].today).toBe(false);
  });

  it('can start a few days before today', () => {
    const days = upcomingDays(4, new Date('2026-12-03T05:30:00Z'), 2);
    expect(days.map((day) => day.key)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    expect(days.map((day) => day.letter)).toEqual(['M', 'T', 'W', 'T']);
    expect(days.map((day) => [day.past, day.today])).toEqual([
      [true, false],
      [true, false],
      [false, true],
      [false, false],
    ]);
  });

  it('crosses the end of daylight saving time without skipping a day', () => {
    const days = upcomingDays(3, new Date('2026-10-31T15:00:00Z'));
    expect(days.map((day) => day.key)).toEqual(['2026-10-31', '2026-11-01', '2026-11-02']);
  });
});

describe('formatPostDate', () => {
  it('formats a date key', () => {
    expect(formatPostDate('2026-12-03')).toBe('Dec 3, 2026');
  });
});
