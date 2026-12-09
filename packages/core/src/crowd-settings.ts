export interface CrowdSettings {
  report_window_minutes: number;
  report_busy_from: number;
  report_packed_from: number;
  busy_from: number;
  packed_from: number;
  min_peak_sessions: number;
}

export type CrowdSettingKey = keyof CrowdSettings;

export interface CrowdSettingField {
  key: CrowdSettingKey;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  integer: boolean;
}

export const DEFAULT_CROWD_SETTINGS: CrowdSettings = {
  report_window_minutes: 20,
  report_busy_from: 1.5,
  report_packed_from: 2.5,
  busy_from: 0.3,
  packed_from: 0.65,
  min_peak_sessions: 8,
};

export const CROWD_SETTING_FIELDS: readonly CrowdSettingField[] = [
  {
    key: 'report_window_minutes',
    label: 'Report window (minutes)',
    description: 'Reports newer than this decide the level. Older ones are ignored.',
    min: 5,
    max: 120,
    step: 1,
    integer: true,
  },
  {
    key: 'report_busy_from',
    label: 'Reports: Busy from',
    description: 'Weighted average of reports (Not busy 1, Busy 2, Packed 3) that shows Busy.',
    min: 1,
    max: 3,
    step: 0.1,
    integer: false,
  },
  {
    key: 'report_packed_from',
    label: 'Reports: Packed from',
    description: 'Weighted average of reports that shows Packed.',
    min: 1,
    max: 3,
    step: 0.1,
    integer: false,
  },
  {
    key: 'busy_from',
    label: 'Menu opens: Busy from',
    description:
      'Share of the usual busiest half hour (0 to 1) that shows Busy when there are no reports.',
    min: 0,
    max: 1,
    step: 0.05,
    integer: false,
  },
  {
    key: 'packed_from',
    label: 'Menu opens: Packed from',
    description: 'Share of the usual busiest half hour that shows Packed.',
    min: 0,
    max: 1,
    step: 0.05,
    integer: false,
  },
  {
    key: 'min_peak_sessions',
    label: 'Fewest people at the busiest time',
    description:
      'Places whose usual busiest half hour has fewer people show no level and no Popular Times.',
    min: 1,
    max: 1000,
    step: 1,
    integer: true,
  },
];

const fieldFor = (key: CrowdSettingKey) =>
  CROWD_SETTING_FIELDS.find((field) => field.key === key) as CrowdSettingField;

export const isCrowdSettingKey = (value: string): value is CrowdSettingKey =>
  CROWD_SETTING_FIELDS.some((field) => field.key === value);

export const crowdSettingError = (key: CrowdSettingKey, value: number): string | null => {
  const field = fieldFor(key);
  if (!Number.isFinite(value)) return `${field.label} needs a number.`;
  if (field.integer && !Number.isInteger(value)) return `${field.label} needs a whole number.`;
  if (value < field.min || value > field.max)
    return `${field.label} must be between ${field.min} and ${field.max}.`;
  return null;
};

export const crowdSettingsError = (settings: CrowdSettings): string | null => {
  for (const field of CROWD_SETTING_FIELDS) {
    const error = crowdSettingError(field.key, settings[field.key]);
    if (error) return error;
  }
  if (settings.report_busy_from >= settings.report_packed_from)
    return 'Reports: Packed from must be above Busy from.';
  if (settings.busy_from >= settings.packed_from)
    return 'Menu opens: Packed from must be above Busy from.';
  return null;
};

export const readCrowdSettings = (value: unknown): CrowdSettings => {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const merged = { ...DEFAULT_CROWD_SETTINGS };
  for (const field of CROWD_SETTING_FIELDS) {
    const raw = source[field.key];
    if (typeof raw === 'number' && crowdSettingError(field.key, raw) === null) {
      merged[field.key] = raw;
    }
  }
  return crowdSettingsError(merged) === null ? merged : { ...DEFAULT_CROWD_SETTINGS };
};
