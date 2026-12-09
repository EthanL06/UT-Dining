import { describe, expect, it } from 'vitest';
import {
  activityLevel,
  barIndexAt,
  crowdNow,
  hourLabel,
  parseCrowdReports,
  popularTimes,
  usualLabel,
} from './crowd.ts';
import { DEFAULT_CROWD_SETTINGS } from './crowd-settings.ts';

const row = (overrides: Partial<Parameters<typeof crowdNow>[0] & object> = {}) => ({
  location_id: 'j2',
  recent: 30,
  usual: 30,
  peak: 60,
  reports: [],
  ...overrides,
});

describe('parseCrowdReports', () => {
  it('keeps valid reports from the last 20 minutes', () => {
    expect(
      parseCrowdReports([
        { level: 2, line: 10, age: 60 },
        { level: 3, line: 7, age: 120 },
        { level: 4, line: 5, age: 30 },
        { level: 1, line: null, age: 1200 },
        'nope',
      ]),
    ).toEqual([
      { level: 2, line: 10, ageSeconds: 60 },
      { level: 3, line: null, ageSeconds: 120 },
    ]);
    expect(parseCrowdReports(null)).toEqual([]);
  });
});

describe('crowdNow', () => {
  it('is unknown without a row or with too little activity', () => {
    expect(crowdNow(null)).toEqual({ kind: 'unknown' });
    expect(crowdNow(row({ recent: 2, peak: 4, usual: 2 }))).toEqual({ kind: 'unknown' });
  });

  it('uses activity against the day’s peak when nobody reported', () => {
    expect(crowdNow(row({ recent: 10, peak: 60 }))).toEqual({
      kind: 'activity',
      level: 1,
    });
    expect(crowdNow(row({ recent: 30, peak: 60 }))).toEqual({
      kind: 'activity',
      level: 2,
    });
    expect(crowdNow(row({ recent: 50, usual: 30, peak: 60 }))).toEqual({
      kind: 'activity',
      level: 3,
    });
  });

  it('lets recent reports decide, newest counting most', () => {
    const now = crowdNow(
      row({
        recent: 5,
        reports: [
          { level: 3, line: 10, age: 30 },
          { level: 3, line: 15, age: 200 },
          { level: 1, line: 0, age: 1100 },
        ],
      }),
    );
    expect(now).toEqual({
      kind: 'reports',
      level: 3,
      count: 3,
      newestMinutes: 0,
      lineMinutes: 10,
    });
  });

  it('has no line when nobody said how long it was', () => {
    const now = crowdNow(row({ reports: [{ level: 2, line: null, age: 400 }] }));
    expect(now).toMatchObject({ kind: 'reports', level: 2, lineMinutes: null, newestMinutes: 6 });
  });

  it('works even when the place has no usual numbers yet', () => {
    expect(
      crowdNow(row({ usual: null, peak: 0, reports: [{ level: 1, line: 0, age: 10 }] })),
    ).toMatchObject({ kind: 'reports', level: 1 });
  });
});

describe('activityLevel', () => {
  it('needs a real peak to rate activity', () => {
    expect(activityLevel(5, 7)).toBeNull();
    expect(activityLevel(0, 8)).toBe(1);
    expect(activityLevel(8, 8)).toBe(3);
  });
});

describe('server settings', () => {
  const tuned = {
    ...DEFAULT_CROWD_SETTINGS,
    report_window_minutes: 10,
    report_packed_from: 2.9,
    busy_from: 0.5,
    packed_from: 0.9,
    min_peak_sessions: 20,
  };

  it('drops reports outside the window', () => {
    const reports = [{ level: 3, line: null, age: 11 * 60 }];
    expect(crowdNow(row({ recent: 0, peak: 0, reports }), tuned)).toEqual({ kind: 'unknown' });
    expect(crowdNow(row({ recent: 0, peak: 0, reports }))).toMatchObject({ level: 3 });
  });

  it('moves the report cutoffs', () => {
    const reports = [
      { level: 3, line: null, age: 0 },
      { level: 2, line: null, age: 0 },
    ];
    expect(crowdNow(row({ reports }))).toMatchObject({ level: 3 });
    expect(crowdNow(row({ reports }), tuned)).toMatchObject({ level: 2 });
  });

  it('moves the menu-open cutoffs and the hide limit', () => {
    expect(activityLevel(24, 60, tuned)).toBe(1);
    expect(activityLevel(36, 60, tuned)).toBe(2);
    expect(activityLevel(10, 19, tuned)).toBeNull();
  });
});

describe('labels', () => {
  it('writes hours with leading zeros', () => {
    expect(hourLabel(6)).toBe('06:00 AM');
    expect(hourLabel(12)).toBe('12:00 PM');
    expect(hourLabel(23)).toBe('11:00 PM');
    expect(hourLabel(24)).toBe('12:00 AM');
  });

  it('names how busy an hour usually is', () => {
    expect(usualLabel(0)).toBe('Usually quiet');
    expect(usualLabel(0.2)).toBe('Usually not busy');
    expect(usualLabel(0.5)).toBe('Usually a little busy');
    expect(usualLabel(0.7)).toBe('Usually busy');
    expect(usualLabel(1)).toBe('Usually as busy as it gets');
  });
});

describe('popularTimes', () => {
  it('is empty with too little data', () => {
    expect(popularTimes([])).toEqual({ kind: 'empty' });
    expect(popularTimes([{ weekday: 1, slot: 48, sessions: 3 }])).toEqual({ kind: 'empty' });
  });

  it('adds slots into hours and scales every day by the busiest hour of the week', () => {
    const times = popularTimes([
      { weekday: 1, slot: 48, sessions: 10 },
      { weekday: 1, slot: 49, sessions: 10 },
      { weekday: 2, slot: 48, sessions: 10 },
      { weekday: 2, slot: 4, sessions: 99 },
      { weekday: 9, slot: 48, sessions: 99 },
    ]);
    if (times.kind !== 'ready') throw new Error('expected ready');
    expect(times.days).toHaveLength(7);
    expect(times.days[1][0]).toEqual({ hour: 6, value: 0 });
    expect(times.days[1].find((item) => item.hour === 12)?.value).toBe(1);
    expect(times.days[2].find((item) => item.hour === 12)?.value).toBe(0.5);
    expect(times.days[1].at(-1)?.hour).toBe(23);
  });
});

describe('barIndexAt', () => {
  it('maps a finger position to the bar under it', () => {
    expect(barIndexAt(0, 180, 18)).toBe(0);
    expect(barIndexAt(95, 180, 18)).toBe(9);
    expect(barIndexAt(179, 180, 18)).toBe(17);
  });

  it('clamps when the finger leaves the chart', () => {
    expect(barIndexAt(-40, 180, 18)).toBe(0);
    expect(barIndexAt(400, 180, 18)).toBe(17);
  });

  it('has no bar before layout or without data', () => {
    expect(barIndexAt(10, 0, 18)).toBeNull();
    expect(barIndexAt(10, 180, 0)).toBeNull();
  });
});
