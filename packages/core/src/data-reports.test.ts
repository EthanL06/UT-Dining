import { describe, expect, it } from 'vitest';
import { countRecentDataReports, describeDataReport } from './data-reports.ts';

const NOW = Date.parse('2026-12-03T02:00:00Z');
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

describe('describeDataReport', () => {
  it('names the kind and the choice', () => {
    expect(describeDataReport('hours', 'closes_earlier')).toBe('Hours: It closes earlier');
    expect(describeDataReport('other', null)).toBe('Something Else');
    expect(describeDataReport('menu', 'unknown_choice')).toBe('Menu: unknown_choice');
  });
});

describe('countRecentDataReports', () => {
  it('counts reports per place and kind in the last day, most first', () => {
    const counts = countRecentDataReports(
      [
        { location_name: 'J2 Dining', kind: 'hours', created_at: hoursAgo(1) },
        { location_name: 'J2 Dining', kind: 'hours', created_at: hoursAgo(5) },
        { location_name: 'J2 Dining', kind: 'hours', created_at: hoursAgo(23) },
        { location_name: 'J2 Dining', kind: 'hours', created_at: hoursAgo(30) },
        { location_name: 'Gong Cha', kind: 'place', created_at: hoursAgo(2) },
      ],
      NOW,
    );
    expect(counts.map((entry) => entry.line)).toEqual([
      'J2 Dining: 3 people reported wrong hours in the last 24 h',
      'Gong Cha: 1 person reported a wrong location or photo in the last 24 h',
    ]);
  });

  it('returns nothing without recent reports', () => {
    expect(
      countRecentDataReports(
        [{ location_name: 'Kins', kind: 'menu', created_at: hoursAgo(48) }],
        NOW,
      ),
    ).toEqual([]);
  });
});
