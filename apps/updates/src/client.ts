import type { Bucket, Platform, StoredRecord } from './protocol.ts';

export type Target = { channel: string; runtimeVersion: string; platform: Platform };

export type RecordList = Target & { latest: StoredRecord | null; history: StoredRecord[] };

export const UPDATES_URLS = {
  prod: 'https://updates.utdining.app',
  dev: 'https://updates-dev.utdining.app',
} as const;
const HASHES_PER_CHECK = 40;

export const chunk = <T>(items: T[], size: number) => {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size)
    chunks.push(items.slice(index, index + size));
  return chunks;
};

export const createClient = (baseUrl: string, bucket: Bucket, token: string) => {
  const root = `${baseUrl.replace(/\/+$/, '')}/admin/${bucket}`;
  const call = async (path: string, init: RequestInit) => {
    const response = await fetch(`${root}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, ...init.headers },
    });
    if (!response.ok) {
      throw new Error(
        `${init.method ?? 'GET'} ${path} failed: ${response.status} ${await response.text()}`,
      );
    }
    return response.json() as Promise<unknown>;
  };
  const query = (target: Target) =>
    new URLSearchParams({
      channel: target.channel,
      'runtime-version': target.runtimeVersion,
      platform: target.platform,
    }).toString();

  return {
    async missing(hashes: string[], refreshDays: number | null) {
      const results = await Promise.all(
        chunk(hashes, HASHES_PER_CHECK).map(
          (part) =>
            call('/missing', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ hashes: part, refreshDays }),
            }) as Promise<{ missing: string[] }>,
        ),
      );
      return results.flatMap((result) => result.missing);
    },
    async putAsset(hash: string, bytes: Uint8Array, contentType: string) {
      await call(`/assets/${hash}`, {
        method: 'PUT',
        headers: { 'content-type': contentType },
        body: bytes,
      });
    },
    async putRecord(target: Target, record: StoredRecord) {
      await call(`/records?${query(target)}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(record),
      });
    },
    async records(target: Target) {
      return (await call(`/records?${query(target)}`, { method: 'GET' })) as RecordList;
    },
  };
};
