import type { ReportRow } from '@ut-dining/core';
import { describe, expect, it } from 'vitest';
import { findReportGroup, peopleLabel, reportsByPlace } from './adminReports';

const row = (overrides: Partial<ReportRow>): ReportRow => ({
  id: 1,
  location_id: 'j2',
  location_name: 'J2 Dining',
  food_name: null,
  kind: 'hours',
  detail: 'closes_earlier',
  note: null,
  menu_date: null,
  meal: null,
  app_version: '2.1.0',
  device_id: 'a',
  status: 'open',
  created_at: '2026-12-03T10:00:00Z',
  ...overrides,
});

describe('reportsByPlace', () => {
  it('groups kinds under each place, busiest place first', () => {
    const places = reportsByPlace([
      row({ id: 1 }),
      row({ id: 2, device_id: 'b' }),
      row({ id: 3, kind: 'menu', detail: 'missing_dish' }),
      row({ id: 4, location_id: 'jj', location_name: 'Jester Java', kind: 'open_closed' }),
    ]);
    expect(places.map((place) => [place.locationName, place.count])).toEqual([
      ['J2 Dining', 3],
      ['Jester Java', 1],
    ]);
    expect(places[0]?.groups.map((group) => [group.kind, group.people])).toEqual([
      ['hours', 2],
      ['menu', 1],
    ]);
  });

  it('is empty when there are no reports', () => {
    expect(reportsByPlace([])).toEqual([]);
  });
});

describe('findReportGroup', () => {
  it('finds a group by key and returns null when it is gone', () => {
    const reports = [row({ id: 1 }), row({ id: 2 })];
    expect(findReportGroup(reports, 'hours:J2 Dining')?.reports).toHaveLength(2);
    expect(findReportGroup(reports, 'menu:J2 Dining')).toBeNull();
  });
});

describe('peopleLabel', () => {
  it('uses singular for one person', () => {
    expect(peopleLabel(1)).toBe('1 person');
    expect(peopleLabel(3)).toBe('3 people');
  });
});
