import {
  type CrowdLevel,
  type CrowdNow,
  type CrowdNowRow,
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

const nowFrom = (loaded: Loaded<readonly CrowdNowRow[]>, locationId: string | null) =>
  loaded.status === 'success' ? crowdNow(findCrowdRow(loaded.data, locationId)) : crowdNow(null);

export const crowdChipView = ({
  enabled,
  isOpen,
  locationId,
  rows,
}: {
  enabled: boolean;
  isOpen: boolean;
  locationId: string | null;
  rows: Loaded<readonly CrowdNowRow[]>;
}): CrowdChipView => {
  if (!enabled || !isOpen || !locationId) return { kind: 'hidden' };
  if (rows.status === 'pending') return { kind: 'pending' };
  const now = nowFrom(rows, locationId);
  switch (now.kind) {
    case 'unknown':
      return { kind: 'ask' };
    case 'reports':
    case 'activity':
      return { kind: 'level', level: now.level, label: `${crowdLevelLabel(now.level)} now` };
  }
};

export const homeCrowdLevel = (
  enabled: boolean,
  isOpen: boolean,
  row: CrowdNowRow | null,
): CrowdLevel | null => {
  if (!enabled || !isOpen) return null;
  const now = crowdNow(row);
  return now.kind === 'unknown' ? null : now.level;
};

export const crowdSheetView = ({
  isOpen,
  locationId,
  rows,
  curve,
}: {
  isOpen: boolean;
  locationId: string | null;
  rows: Loaded<readonly CrowdNowRow[]>;
  curve: Loaded<readonly CurveRow[]>;
}): CrowdSheetView => {
  if (!locationId || rows.status === 'pending' || curve.status === 'pending') {
    return { kind: 'loading' };
  }
  return {
    kind: 'ready',
    now: isOpen ? nowFrom(rows, locationId) : { kind: 'unknown' },
    times: curve.status === 'success' ? popularTimes(curve.data) : { kind: 'empty' },
    canReport: isOpen,
  };
};
