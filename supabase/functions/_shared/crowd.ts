import { type HogQuery, hogRows, num } from './traffic.ts';

export const BUCKET_MS = 15 * 60 * 1000;
export const BACKFILL_MS = 28 * 24 * 60 * 60 * 1000;
export const CHUNK_MS = 3 * 24 * 60 * 60 * 1000;
export const OVERLAP_MS = 60 * 60 * 1000;

const SCREEN_NAME = 'properties.$screen_name';
const ROUTE_NAME = "'^[a-z0-9_/\\\\[\\\\]()-]*$'";
const PLACE_VIEW = `event = '$screen' and properties.location is null and not startsWith(ifNull(${SCREEN_NAME}, '/'), '/') and not match(ifNull(${SCREEN_NAME}, '/'), ${ROUTE_NAME})`;

const floorToBucket = (ms: number) => Math.floor(ms / BUCKET_MS) * BUCKET_MS;
const hogTime = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

export interface SyncWindow {
  start: number;
  end: number;
}

export const syncWindows = (lastBucket: string | null, now: number): SyncWindow[] => {
  const end = floorToBucket(now) + BUCKET_MS;
  const last = lastBucket ? Date.parse(lastBucket) : Number.NaN;
  const from = Number.isFinite(last)
    ? Math.max(floorToBucket(last) - OVERLAP_MS, end - BACKFILL_MS)
    : floorToBucket(now - BACKFILL_MS);
  const windows: SyncWindow[] = [];
  for (let start = from; start < end; start += CHUNK_MS) {
    windows.push({ start, end: Math.min(start + CHUNK_MS, end) });
  }
  return windows;
};

export const crowdQuery = (window: SyncWindow): HogQuery => ({
  query: `select ${SCREEN_NAME} as name, formatDateTime(toStartOfInterval(toTimeZone(timestamp, 'UTC'), interval 15 minute), '%Y-%m-%dT%H:%i:00Z') as bucket, uniqIf(properties.$session_id, properties.$session_id != '') as sessions from events where ${PLACE_VIEW} and timestamp >= toDateTime({start}, 'UTC') and timestamp < toDateTime({end}, 'UTC') group by name, bucket limit 50000`,
  values: { start: hogTime(window.start), end: hogTime(window.end) },
});

export interface ActivityRow {
  location_id: string;
  bucket: string;
  sessions: number;
}

export const toActivityRows = (
  body: unknown,
  places: { id: string; name: string | null }[],
): ActivityRow[] | null => {
  const rows = hogRows(body);
  if (!rows) return null;
  const ids = new Map(places.filter((place) => place.name).map((place) => [place.name, place.id]));
  const merged = new Map<string, ActivityRow>();
  for (const [name, bucket, sessions] of rows) {
    const id = typeof name === 'string' ? ids.get(name) : undefined;
    if (!id || typeof bucket !== 'string' || !Number.isFinite(Date.parse(bucket))) continue;
    const key = `${id}|${bucket}`;
    const count = Math.max(0, Math.round(num(sessions)));
    const existing = merged.get(key);
    merged.set(key, { location_id: id, bucket, sessions: (existing?.sessions ?? 0) + count });
  }
  return [...merged.values()];
};
