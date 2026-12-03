export const DATA_REPORT_KINDS = ['hours', 'menu', 'open_closed', 'place', 'other'] as const;

export type DataReportKind = (typeof DATA_REPORT_KINDS)[number];

export const DATA_REPORT_KIND_LABELS: Record<DataReportKind, string> = {
  hours: 'Hours',
  menu: 'Menu',
  open_closed: 'Open or Closed',
  place: 'Location or Photo',
  other: 'Something Else',
};

export const DATA_REPORT_DETAIL_LABELS: Record<string, string> = {
  closes_earlier: 'It closes earlier',
  opens_later: 'It opens later',
  closed_today: "It's closed today",
  not_served: "It isn't being served",
  missing_dish: 'A dish is missing',
  wrong_meal: 'Wrong meal or day',
  actually_closed: "It's closed right now",
  actually_open: "It's open right now",
  wrong_pin: 'The map pin is in the wrong spot',
  wrong_address: 'The address is wrong',
  wrong_photo: 'The photo is wrong',
  nutrition: 'Calories or nutrition',
  allergens: 'Allergens or diet labels',
  other: 'Something else',
};

const TOPICS: Record<DataReportKind, string> = {
  hours: 'wrong hours',
  menu: 'a wrong menu',
  open_closed: 'a wrong open or closed status',
  place: 'a wrong location or photo',
  other: 'something else wrong',
};

export const isDataReportKind = (value: string): value is DataReportKind =>
  (DATA_REPORT_KINDS as readonly string[]).includes(value);

export const describeDataReport = (kind: string, detail: string | null): string => {
  const label = isDataReportKind(kind) ? DATA_REPORT_KIND_LABELS[kind] : kind;
  const detailLabel = detail ? (DATA_REPORT_DETAIL_LABELS[detail] ?? detail) : null;
  return detailLabel ? `${label}: ${detailLabel}` : label;
};

export interface DataReportCountInput {
  location_name: string;
  kind: string;
  created_at: string;
}

export interface DataReportCount {
  location: string;
  kind: string;
  count: number;
  line: string;
}

export const ALERT_REPORTS_PER_DAY = 3;

export const countRecentDataReports = (
  reports: DataReportCountInput[],
  now: number,
  hours = 24,
): DataReportCount[] => {
  const since = now - hours * 3_600_000;
  const counts = new Map<string, { location: string; kind: string; count: number }>();
  for (const report of reports) {
    if (Date.parse(report.created_at) < since) continue;
    const key = `${report.location_name}\u001f${report.kind}`;
    const entry = counts.get(key) ?? {
      location: report.location_name,
      kind: report.kind,
      count: 0,
    };
    entry.count += 1;
    counts.set(key, entry);
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.location.localeCompare(b.location))
    .map((entry) => ({
      ...entry,
      line: `${entry.location}: ${entry.count} ${entry.count === 1 ? 'person' : 'people'} reported ${
        isDataReportKind(entry.kind) ? TOPICS[entry.kind] : entry.kind
      } in the last ${hours} h`,
    }));
};
