import {
  CROWD_SETTING_FIELDS,
  type CrowdSettingKey,
  type CrowdSettings,
  cleanUpdateMessage,
  crowdSettingsError,
  FEATURE_SWITCHES,
  type FeatureSwitch,
  type FeatureSwitches,
  readCrowdSettings,
  readFeatureSwitches,
  withFeatureSwitch,
} from '@ut-dining/core';

export type ServerSettings = {
  id: string;
  storedSwitches: unknown;
  switches: FeatureSwitches;
  updateMessage: string | null;
  minRatings: number;
  requiredVersion: string;
  crowd: CrowdSettings;
};

export type SettingsRow = {
  id: string;
  feature_switches: unknown;
  update_message: string | null;
  min_dish_ratings: number;
  app_version: string;
  crowd_settings: unknown;
};

export type SettingsChanges = {
  feature_switches?: Record<string, unknown>;
  update_message?: string | null;
  min_dish_ratings?: number;
  crowd_settings?: CrowdSettings;
};

export type SettingsDraft = {
  switches: FeatureSwitches;
  updateMessage: string;
  minRatings: string;
  crowd: Record<CrowdSettingKey, string>;
};

export type DraftCheck =
  | { kind: 'unchanged' }
  | { kind: 'invalid'; message: string }
  | { kind: 'ok'; changes: SettingsChanges };

export const MIN_RATINGS_MAX = 1000;

export const toServerSettings = (row: SettingsRow): ServerSettings => ({
  id: row.id,
  storedSwitches: row.feature_switches,
  switches: readFeatureSwitches(row.feature_switches),
  updateMessage: row.update_message,
  minRatings: row.min_dish_ratings,
  requiredVersion: row.app_version,
  crowd: readCrowdSettings(row.crowd_settings),
});

export const toDraft = (settings: ServerSettings): SettingsDraft => ({
  switches: settings.switches,
  updateMessage: settings.updateMessage ?? '',
  minRatings: String(settings.minRatings),
  crowd: Object.fromEntries(
    CROWD_SETTING_FIELDS.map(({ key }) => [key, String(settings.crowd[key])]),
  ) as Record<CrowdSettingKey, string>,
});

const parseCrowd = (draft: SettingsDraft['crowd']): CrowdSettings | string => {
  const parsed = {} as CrowdSettings;
  for (const field of CROWD_SETTING_FIELDS) {
    const text = draft[field.key].trim();
    const value = /^\d*\.?\d+$/.test(text) ? Number(text) : Number.NaN;
    parsed[field.key] = value;
  }
  return crowdSettingsError(parsed) ?? parsed;
};

const parseMinRatings = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 1 && value <= MIN_RATINGS_MAX ? value : null;
};

export const checkDraft = (settings: ServerSettings, draft: SettingsDraft): DraftCheck => {
  const minRatings = parseMinRatings(draft.minRatings);
  if (minRatings === null) {
    return {
      kind: 'invalid',
      message: `Votes to show a score has to be a whole number from 1 to ${MIN_RATINGS_MAX}.`,
    };
  }

  const crowd = parseCrowd(draft.crowd);
  if (typeof crowd === 'string') return { kind: 'invalid', message: crowd };

  const changes: SettingsChanges = {};
  const changedSwitches = FEATURE_SWITCHES.map(({ key }): FeatureSwitch => key).filter(
    (key) => draft.switches[key] !== settings.switches[key],
  );
  if (changedSwitches.length > 0) {
    let stored: unknown = settings.storedSwitches;
    for (const key of changedSwitches) stored = withFeatureSwitch(stored, key, draft.switches[key]);
    changes.feature_switches = stored as Record<string, unknown>;
  }

  const message = cleanUpdateMessage(draft.updateMessage);
  if (message !== settings.updateMessage) changes.update_message = message;
  if (minRatings !== settings.minRatings) changes.min_dish_ratings = minRatings;
  if (CROWD_SETTING_FIELDS.some(({ key }) => crowd[key] !== settings.crowd[key])) {
    changes.crowd_settings = crowd;
  }

  return Object.keys(changes).length === 0 ? { kind: 'unchanged' } : { kind: 'ok', changes };
};

export const changedSwitchLabels = (settings: ServerSettings, draft: SettingsDraft): string[] =>
  FEATURE_SWITCHES.filter(({ key }) => draft.switches[key] !== settings.switches[key]).map(
    ({ label, key }) => `${label} ${draft.switches[key] ? 'on' : 'off'}`,
  );
