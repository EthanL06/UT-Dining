export const SYNC_TABLE_GROUPS = ['places', 'app_information', 'inbox', 'dish_scores'] as const;

export type SyncTableGroup = (typeof SYNC_TABLE_GROUPS)[number];

export type SyncTableVersions = Partial<Record<SyncTableGroup, string>>;

const isGroup = (name: string): name is SyncTableGroup =>
  (SYNC_TABLE_GROUPS as readonly string[]).includes(name);

export const parseSyncTableVersions = (value: unknown): SyncTableVersions | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const versions: SyncTableVersions = {};
  for (const [name, version] of Object.entries(value)) {
    if (isGroup(name) && typeof version === 'string' && version.length > 0) {
      versions[name] = version;
    }
  }
  return versions;
};

export const localTableVersion = (schemaVersion: number, remoteVersion: string) =>
  `${schemaVersion}:${remoteVersion}`;

interface TableSyncInput {
  remote: SyncTableVersions | null;
  synced: SyncTableVersions;
  schemaVersion: number;
  force: boolean;
  hasPlaces: boolean;
  groups?: readonly SyncTableGroup[];
}

export const planTableSync = ({
  remote,
  synced,
  schemaVersion,
  force,
  hasPlaces,
  groups = SYNC_TABLE_GROUPS,
}: TableSyncInput): SyncTableGroup[] =>
  groups.filter((group) => {
    if (force || remote === null) return true;
    if (group === 'places' && !hasPlaces) return true;
    const version = remote[group];
    return version === undefined || localTableVersion(schemaVersion, version) !== synced[group];
  });
