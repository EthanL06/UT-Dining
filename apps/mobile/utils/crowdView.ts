import {
  type CrowdLevel,
  type CrowdNow,
  type CrowdNowRow,
  type CrowdSettings,
  type CurveRow,
  crowdLevelLabel,
  crowdNow,
  type PopularTimes,
  popularTimes,
} from '@ut-dining/core';

export type Loaded<T> =
  | { status: 'pending' }
  | { status: 'error' }
  | { status: 'success'; data: T };

export interface CrowdSnapshot {
  rows: readonly CrowdNowRow[];
  settings: CrowdSettings;
}

export type CrowdChipView =
  | { kind: 'hidden' }
  | { kind: 'pending' }
  | { kind: 'ask' }
  | { kind: 'level'; level: CrowdLevel; label: string };

export type CrowdSheetView =
  | { kind: 'loading' }
  | { kind: 'ready'; now: CrowdNow; times: PopularTimes; canReport: boolean };

export const findCrowdRow = (
  rows: readonly CrowdNowRow[],
  locationId: string | null | undefined,
): CrowdNowRow | null =>
  locationId ? (rows.find((row) => row.location_id === locationId) ?? null) : null;

const nowFrom = (loaded: Loaded<CrowdSnapshot>, locationId: string | null) =>
  loaded.status === 'success'
    ? crowdNow(findCrowdRow(loaded.data.rows, locationId), loaded.data.settings)
    : crowdNow(null);

export const crowdChipView = ({
  enabled,
  isOpen,
  locationId,
  crowd,
}: {
  enabled: boolean;
  isOpen: boolean;
  locationId: string | null;
  crowd: Loaded<CrowdSnapshot>;
}): CrowdChipView => {
  if (!enabled || !isOpen || !locationId) return { kind: 'hidden' };
  if (crowd.status === 'pending') return { kind: 'pending' };
  const now = nowFrom(crowd, locationId);
  switch (now.kind) {
    case 'unknown':
      return { kind: 'ask' };
    case 'reports':
    case 'activity':
      return { kind: 'level', level: now.level, label: crowdLevelLabel(now.level) };
  }
};

export const homeCrowdLevel = (
  enabled: boolean,
  isOpen: boolean,
  row: CrowdNowRow | null,
  settings: CrowdSettings,
): CrowdLevel | null => {
  if (!enabled || !isOpen) return null;
  const now = crowdNow(row, settings);
  return now.kind === 'unknown' ? null : now.level;
};

export const crowdSheetView = ({
  isOpen,
  locationId,
  crowd,
  curve,
}: {
  isOpen: boolean;
  locationId: string | null;
  crowd: Loaded<CrowdSnapshot>;
  curve: Loaded<readonly CurveRow[]>;
}): CrowdSheetView => {
  if (!locationId || crowd.status === 'pending' || curve.status === 'pending') {
    return { kind: 'loading' };
  }
  const settings = crowd.status === 'success' ? crowd.data.settings : undefined;
  return {
    kind: 'ready',
    now: isOpen ? nowFrom(crowd, locationId) : { kind: 'unknown' },
    times: curve.status === 'success' ? popularTimes(curve.data, settings) : { kind: 'empty' },
    canReport: isOpen,
  };
};
