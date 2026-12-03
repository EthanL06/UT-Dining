import { describe, expect, it } from 'vitest';
import {
  countByKind,
  groupReports,
  groupSummary,
  parseReportStatus,
  type ReportRow,
  reportHeadline,
  weeklyHours,
} from './data-report-inbox.ts';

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
  app_version: '2.0.0',
  device_id: 'device-a',
  status: 'open',
  created_at: '2026-12-03T01:00:00Z',
  ...overrides,
});

describe('parseReportStatus', () => {
  it('falls back to open', () => {
    expect(parseReportStatus('resolved')).toBe('resolved');
    expect(parseReportStatus(['dismissed'])).toBe('dismissed');
    expect(parseReportStatus('nope')).toBe('open');
    expect(parseReportStatus(undefined)).toBe('open');
  });
});

describe('groupReports', () => {
  it('groups by place and kind, newest report first, counting people once', () => {
    const groups = groupReports([
      row({ id: 1, created_at: '2026-12-03T00:00:00Z' }),
      row({ id: 2, created_at: '2026-12-03T01:30:00Z', note: 'Sign says 7' }),
      row({ id: 3, created_at: '2026-12-03T01:00:00Z', device_id: 'device-b' }),
      row({ id: 4, created_at: '2026-12-03T01:10:00Z', device_id: 'device-a' }),
      row({ id: 5, kind: 'menu', detail: 'not_served', food_name: 'Tofu Bowl' }),
    ]);
    expect(groups.map((group) => group.key)).toEqual(['hours:J2 Dining', 'menu:J2 Dining']);
    expect(groups[0].reports.map((report) => report.id)).toEqual([2, 4, 3, 1]);
    expect(groups[0].people).toBe(2);
    expect(groups[0].kindLabel).toBe('Hours');
    expect(groupSummary(groups[0])).toBe('"Sign says 7"');
    expect(groupSummary(groups[1])).toBe("Tofu Bowl. Menu: It isn't being served");
  });
});

describe('countByKind', () => {
  it('counts each kind, most first', () => {
    expect(
      countByKind([row({}), row({ kind: 'menu' }), row({ kind: 'menu' })]).map(
        (entry) => `${entry.label} ${entry.count}`,
      ),
    ).toEqual(['Menu 2', 'Hours 1']);
  });
});

describe('reportHeadline', () => {
  it('describes the choice', () => {
    expect(reportHeadline(row({}))).toBe('Hours: It closes earlier');
  });
});

describe('weeklyHours', () => {
  it('lists every day with its ranges', () => {
    const hours = weeklyHours({
      monday: { isClosed: false, timeRanges: [{ open: 700, close: 2000 }] },
    });
    expect(hours[0]).toEqual({ day: 'Sunday', hours: 'Closed' });
    expect(hours[1]).toEqual({ day: 'Monday', hours: '07:00 AM - 08:00 PM' });
  });
});
