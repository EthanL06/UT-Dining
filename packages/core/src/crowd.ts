export type CrowdLevel = 1 | 2 | 3;
export type CrowdComparison = 'quieter' | 'usual' | 'busier';
export type LineMinutes = 0 | 5 | 10 | 15;

export interface CrowdReport {
  level: CrowdLevel;
  line: LineMinutes | null;
  ageSeconds: number;
}

export interface CrowdNowRow {
  location_id: string;
  recent: number;
  usual: number | null;
  peak: number;
  reports: unknown;
}

export type CrowdNow =
  | { kind: 'unknown' }
  | {
      kind: 'reports';
      level: CrowdLevel;
      count: number;
      newestMinutes: number;
      lineMinutes: LineMinutes | null;
      compared: CrowdComparison | null;
    }
  | { kind: 'activity'; level: CrowdLevel; compared: CrowdComparison | null };

export interface CurveRow {
  weekday: number;
  slot: number;
  sessions: number;
}

export interface PopularHour {
  hour: number;
  value: number;
}

export type PopularTimes = { kind: 'empty' } | { kind: 'ready'; days: PopularHour[][] };

export const REPORT_WINDOW_SECONDS = 20 * 60;
export const MIN_PEAK_SESSIONS = 8;
export const MIN_USUAL_SESSIONS = 4;
export const FIRST_HOUR = 6;
export const LAST_HOUR = 23;
export const LINE_CHOICES: readonly LineMinutes[] = [0, 5, 10, 15];
export const CROWD_LEVELS: readonly CrowdLevel[] = [1, 2, 3];

const isLevel = (value: unknown): value is CrowdLevel => value === 1 || value === 2 || value === 3;
const isLine = (value: unknown): value is LineMinutes =>
  value === 0 || value === 5 || value === 10 || value === 15;

export const parseCrowdReports = (value: unknown): CrowdReport[] => {
  if (!Array.isArray(value)) return [];
  const reports: CrowdReport[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const { level, line, age } = item as { level?: unknown; line?: unknown; age?: unknown };
    if (!isLevel(level) || typeof age !== 'number' || age < 0 || age >= REPORT_WINDOW_SECONDS) {
      continue;
    }
    reports.push({ level, line: isLine(line) ? line : null, ageSeconds: age });
  }
  return reports;
};

const clampLevel = (value: number): CrowdLevel => (value < 1.5 ? 1 : value < 2.5 ? 2 : 3);

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
};

export const compareToUsual = (recent: number, usual: number | null): CrowdComparison | null => {
  if (usual === null || usual < MIN_USUAL_SESSIONS) return null;
  const ratio = recent / usual;
  if (ratio > 1.4) return 'busier';
  if (ratio < 0.6) return 'quieter';
  return 'usual';
};

export const activityLevel = (recent: number, peak: number): CrowdLevel | null => {
  if (peak < MIN_PEAK_SESSIONS) return null;
  const ratio = recent / peak;
  if (ratio < 0.3) return 1;
  if (ratio < 0.65) return 2;
  return 3;
};

export const crowdNow = (row: CrowdNowRow | null | undefined): CrowdNow => {
  if (!row) return { kind: 'unknown' };
  const compared = compareToUsual(row.recent, row.usual);
  const reports = parseCrowdReports(row.reports);
  if (reports.length > 0) {
    let weighted = 0;
    let weights = 0;
    for (const report of reports) {
      const weight = Math.max(0.2, 1 - report.ageSeconds / REPORT_WINDOW_SECONDS);
      weighted += report.level * weight;
      weights += weight;
    }
    const lines = reports.flatMap((report) => (report.line === null ? [] : [report.line]));
    return {
      kind: 'reports',
      level: clampLevel(weighted / weights),
      count: reports.length,
      newestMinutes: Math.floor(Math.min(...reports.map((report) => report.ageSeconds)) / 60),
      lineMinutes: lines.length > 0 ? (median(lines) as LineMinutes) : null,
      compared,
    };
  }
  const level = activityLevel(row.recent, row.peak);
  if (level === null) return { kind: 'unknown' };
  return { kind: 'activity', level, compared };
};

export const crowdLevelLabel = (level: CrowdLevel): string => {
  switch (level) {
    case 1:
      return 'Not busy';
    case 2:
      return 'Busy';
    case 3:
      return 'Packed';
  }
};

export const lineLabel = (minutes: LineMinutes): string => {
  switch (minutes) {
    case 0:
      return 'No line';
    case 5:
      return '~5 min line';
    case 10:
      return '~10 min line';
    case 15:
      return '15+ min line';
  }
};

export const lineChoiceLabel = (minutes: LineMinutes): string => {
  switch (minutes) {
    case 0:
      return 'None';
    case 5:
      return '~5 min';
    case 10:
      return '~10 min';
    case 15:
      return '15+ min';
  }
};

export const comparisonLabel = (compared: CrowdComparison): string => {
  switch (compared) {
    case 'busier':
      return 'Busier than usual';
    case 'usual':
      return 'About as busy as usual';
    case 'quieter':
      return 'Quieter than usual';
  }
};

export const reportsLabel = (count: number, newestMinutes: number): string => {
  const reports = `${count} ${count === 1 ? 'report' : 'reports'}`;
  return `${reports} · ${newestMinutes < 1 ? 'just now' : `${newestMinutes} min ago`}`;
};

export const crowdSubtitle = (now: CrowdNow): string | null => {
  switch (now.kind) {
    case 'unknown':
      return null;
    case 'reports':
      return reportsLabel(now.count, now.newestMinutes);
    case 'activity':
      return now.compared ? comparisonLabel(now.compared) : null;
  }
};

export const popularTimes = (rows: readonly CurveRow[]): PopularTimes => {
  const days = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const row of rows) {
    if (row.weekday < 0 || row.weekday > 6 || row.slot < 0 || row.slot > 95) continue;
    days[row.weekday][Math.floor(row.slot / 4)] += Math.max(0, row.sessions);
  }
  let max = 0;
  for (const day of days) {
    for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour++) max = Math.max(max, day[hour]);
  }
  if (max < MIN_PEAK_SESSIONS) return { kind: 'empty' };
  return {
    kind: 'ready',
    days: days.map((day) =>
      Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, index) => {
        const hour = FIRST_HOUR + index;
        return { hour, value: day[hour] / max };
      }),
    ),
  };
};

export const usualLabel = (value: number): string => {
  if (value < 0.05) return 'Usually quiet';
  if (value < 0.3) return 'Usually not busy';
  if (value < 0.6) return 'Usually a little busy';
  if (value < 0.85) return 'Usually busy';
  return 'Usually as busy as it gets';
};

export const hourLabel = (hour: number): string => {
  const hours = ((hour % 24) + 24) % 24;
  const shown = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(shown).padStart(2, '0')}:00 ${hours >= 12 ? 'PM' : 'AM'}`;
};
