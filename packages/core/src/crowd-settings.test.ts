import { describe, expect, it } from 'vitest';
import {
  CROWD_SETTING_FIELDS,
  crowdSettingError,
  crowdSettingsError,
  DEFAULT_CROWD_SETTINGS,
  isCrowdSettingKey,
  readCrowdSettings,
} from './crowd-settings.ts';

describe('readCrowdSettings', () => {
  it('uses the defaults for a missing or empty value', () => {
    expect(readCrowdSettings(null)).toEqual(DEFAULT_CROWD_SETTINGS);
    expect(readCrowdSettings({})).toEqual(DEFAULT_CROWD_SETTINGS);
  });

  it('takes valid values and ignores bad ones', () => {
    expect(
      readCrowdSettings({ report_window_minutes: 30, busy_from: 'x', min_peak_sessions: 2.5 }),
    ).toEqual({ ...DEFAULT_CROWD_SETTINGS, report_window_minutes: 30 });
  });

  it('falls back to the defaults when the cutoffs cross', () => {
    expect(readCrowdSettings({ busy_from: 0.8, packed_from: 0.5 })).toEqual(DEFAULT_CROWD_SETTINGS);
  });
});

describe('validation', () => {
  it('checks each field against its range', () => {
    expect(crowdSettingError('report_window_minutes', 4)).toMatch(/between 5 and 120/);
    expect(crowdSettingError('min_peak_sessions', 2.5)).toMatch(/whole number/);
    expect(crowdSettingError('busy_from', 0.4)).toBeNull();
  });

  it('needs Packed above Busy', () => {
    expect(
      crowdSettingsError({
        ...DEFAULT_CROWD_SETTINGS,
        report_busy_from: 2.5,
        report_packed_from: 2,
      }),
    ).toMatch(/Reports/);
    expect(crowdSettingsError(DEFAULT_CROWD_SETTINGS)).toBeNull();
  });

  it('knows every key and keeps the defaults valid', () => {
    expect(CROWD_SETTING_FIELDS.map((field) => field.key)).toEqual(
      Object.keys(DEFAULT_CROWD_SETTINGS),
    );
    expect(isCrowdSettingKey('busy_from')).toBe(true);
    expect(isCrowdSettingKey('nope')).toBe(false);
  });
});
