import {
  DATA_REPORT_KIND_LABELS,
  type DataReportKind,
  describeDataReport,
  isDataReportKind,
} from './data-reports.ts';
import { getOpenRanges, type ServiceHours, WEEKDAYS } from './hours.ts';

export const REPORT_STATUSES = ['open', 'resolved', 'dismissed'] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface ReportRow {
  id: number;
  location_id: string | null;
  location_name: string;
  food_name: string | null;
  kind: string;
  detail: string | null;
  note: string | null;
  menu_date: string | null;
  meal: string | null;
  app_version: string | null;
  device_id: string;
  status: string;
  created_at: string;
}

export interface ReportGroup {
  key: string;
  locationId: string | null;
  locationName: string;
  kind: string;
  kindLabel: string;
  reports: ReportRow[];
  people: number;
  latestAt: string;
}

export const parseReportStatus = (value: string | string[] | undefined): ReportStatus => {
  const status = Array.isArray(value) ? value[0] : value;
  return REPORT_STATUSES.find((entry) => entry === status) ?? 'open';
};

export const groupKey = (report: Pick<ReportRow, 'location_name' | 'kind'>) =>
  `${report.kind}:${report.location_name}`;

const kindLabel = (kind: string) =>
  isDataReportKind(kind) ? DATA_REPORT_KIND_LABELS[kind as DataReportKind] : kind;

export const groupReports = (reports: ReportRow[]): ReportGroup[] => {
  const groups = new Map<string, ReportGroup>();
  const sorted = [...reports].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const report of sorted) {
    const key = groupKey(report);
    const group = groups.get(key) ?? {
      key,
      locationId: report.location_id,
      locationName: report.location_name,
      kind: report.kind,
      kindLabel: kindLabel(report.kind),
      reports: [],
      people: 0,
      latestAt: report.created_at,
    };
    group.reports.push(report);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    people: new Set(group.reports.map((report) => report.device_id)).size,
  }));
};

export const countByKind = (reports: ReportRow[]) => {
  const counts = new Map<string, { kind: string; label: string; count: number }>();
  for (const report of reports) {
    const entry = counts.get(report.kind) ?? {
      kind: report.kind,
      label: kindLabel(report.kind),
      count: 0,
    };
    entry.count += 1;
    counts.set(report.kind, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
};

export const reportHeadline = (report: ReportRow) => {
  const what = describeDataReport(report.kind, report.detail);
  return report.food_name ? `${report.food_name}. ${what}` : what;
};

export const groupSummary = (group: ReportGroup) => {
  const first = group.reports[0];
  return first?.note ? `"${first.note}"` : reportHeadline(first);
};

const formatTime = (time: number) => {
  const hours = Math.floor(time / 100);
  const minutes = time % 100;
  const display = hours % 12 === 0 ? 12 : hours % 12;
  const period = hours >= 12 && hours < 24 ? 'PM' : 'AM';
  return `${String(display).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
};

export const weeklyHours = (hours: unknown) =>
  WEEKDAYS.map((day) => {
    const ranges = getOpenRanges(hours as Partial<ServiceHours> | null, day);
    return {
      day: `${day.charAt(0).toUpperCase()}${day.slice(1)}`,
      hours:
        ranges && ranges.length > 0
          ? ranges
              .map((range) => `${formatTime(range.open)} - ${formatTime(range.close)}`)
              .join(', ')
          : 'Closed',
    };
  });
