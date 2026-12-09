import { describe, expect, it } from 'vitest';
import worker from './index.ts';

type Stored = { body: Uint8Array; contentType?: string; uploaded: Date };

const fakeBucket = () => {
  const objects = new Map<string, Stored>();
  const toBytes = async (value: unknown) => {
    if (typeof value === 'string') return new TextEncoder().encode(value);
    return new Uint8Array(await new Response(value as BodyInit).arrayBuffer());
  };
  const bucket = {
    objects,
    async head(key: string) {
      const object = objects.get(key);
      return object ? { key, uploaded: object.uploaded } : null;
    },
    async get(key: string) {
      const object = objects.get(key);
      if (!object) return null;
      return {
        body: new Blob([object.body]).stream(),
        httpMetadata: { contentType: object.contentType },
        httpEtag: '"etag"',
        json: async () => JSON.parse(new TextDecoder().decode(object.body)),
      };
    },
    async put(key: string, value: unknown, options?: { httpMetadata?: { contentType?: string } }) {
      objects.set(key, {
        body: await toBytes(value),
        contentType: options?.httpMetadata?.contentType,
        uploaded: new Date(),
      });
    },
    async list({ prefix }: { prefix: string }) {
      return {
        objects: [...objects.keys()]
          .filter((key) => key.startsWith(prefix))
          .map((key) => ({ key })),
      };
    },
  };
  return bucket;
};

const setup = () => {
  const prod = fakeBucket();
  const dev = fakeBucket();
  const env = {
    UPDATES_PROD: prod as unknown as R2Bucket,
    UPDATES_DEV: dev as unknown as R2Bucket,
    PUBLISH_TOKEN_PROD: 'prod-token',
    PUBLISH_TOKEN_DEV: 'dev-token',
  };
  const call = (path: string, init?: RequestInit) =>
    worker.fetch(new Request(`https://updates.utdining.app${path}`, init), env);
  return { prod, dev, call };
};

const update = {
  kind: 'update',
  id: '11111111-2222-3333-4444-555555555555',
  createdAt: '2026-12-09T05:00:00.000Z',
  message: 'fix: menu',
  gitCommit: 'abc1234',
  body: '{"id":"11111111-2222-3333-4444-555555555555"}',
  signature: 'c2ln',
};

const manifestHeaders = (channel: string, extra: Record<string, string> = {}) => ({
  'expo-platform': 'ios',
  'expo-runtime-version': 'abc123',
  'expo-channel-name': channel,
  'expo-protocol-version': '1',
  accept: 'multipart/mixed,application/expo+json,application/json',
  ...extra,
});

const HASH = '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU';

describe('update worker', () => {
  it('answers 204 before anything is published', async () => {
    const { call } = setup();
    const response = await call('/', { headers: manifestHeaders('staging') });
    expect(response.status).toBe(204);
    expect(response.headers.get('expo-protocol-version')).toBe('1');
  });

  it('serves a published update as a signed multipart manifest', async () => {
    const { call } = setup();
    const put = await call(
      '/admin/dev/records?channel=staging&runtime-version=abc123&platform=ios',
      {
        method: 'PUT',
        headers: { authorization: 'Bearer dev-token' },
        body: JSON.stringify(update),
      },
    );
    expect(put.status).toBe(200);

    const response = await call('/', { headers: manifestHeaders('staging') });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/^multipart\/mixed; boundary=/);
    const body = await response.text();
    expect(body).toContain('name="manifest"');
    expect(body).toContain('expo-signature: sig="c2ln", keyid="main"');
    expect(body).toContain(`\r\n\r\n${update.body}\r\n`);

    const current = await call('/', {
      headers: manifestHeaders('staging', { 'expo-current-update-id': update.id }),
    });
    expect(current.status).toBe(204);
  });

  it('shows the newest publish of a channel without the manifest', async () => {
    const { call } = setup();
    expect((await call('/channels/staging')).status).toBe(404);
    await call('/admin/dev/records?channel=staging&runtime-version=abc123&platform=ios', {
      method: 'PUT',
      headers: { authorization: 'Bearer dev-token' },
      body: JSON.stringify(update),
    });
    const response = await call('/channels/staging');
    expect(await response.json()).toEqual({
      channel: 'staging',
      runtimeVersion: 'abc123',
      platform: 'ios',
      kind: 'update',
      id: update.id,
      createdAt: update.createdAt,
      message: 'fix: menu',
      gitCommit: 'abc1234',
    });
    expect((await call('/channels/production')).status).toBe(404);
  });

  it('keeps each channel apart', async () => {
    const { call } = setup();
    await call('/admin/dev/records?channel=pr-12&runtime-version=abc123&platform=ios', {
      method: 'PUT',
      headers: { authorization: 'Bearer dev-token' },
      body: JSON.stringify(update),
    });
    expect((await call('/', { headers: manifestHeaders('staging') })).status).toBe(204);
    expect((await call('/', { headers: manifestHeaders('pr-12') })).status).toBe(200);
  });

  it('never lets the dev token publish to production', async () => {
    const { call, prod } = setup();
    const withDevToken = await call(
      '/admin/prod/records?channel=production&runtime-version=2.2.0&platform=ios',
      {
        method: 'PUT',
        headers: { authorization: 'Bearer dev-token' },
        body: JSON.stringify(update),
      },
    );
    expect(withDevToken.status).toBe(401);
    const wrongBucket = await call(
      '/admin/dev/records?channel=production&runtime-version=2.2.0&platform=ios',
      {
        method: 'PUT',
        headers: { authorization: 'Bearer dev-token' },
        body: JSON.stringify(update),
      },
    );
    expect(wrongBucket.status).toBe(400);
    expect(prod.objects.size).toBe(0);
  });

  it('never lets the prod token publish a dev channel', async () => {
    const { call } = setup();
    const response = await call(
      '/admin/prod/records?channel=staging&runtime-version=abc&platform=ios',
      {
        method: 'PUT',
        headers: { authorization: 'Bearer prod-token' },
        body: JSON.stringify(update),
      },
    );
    expect(response.status).toBe(400);
  });

  it('uploads, reports and serves assets', async () => {
    const { call } = setup();
    const auth = { authorization: 'Bearer dev-token' };
    const before = await call('/admin/dev/missing', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ hashes: [HASH] }),
    });
    expect(await before.json()).toEqual({ missing: [HASH] });

    await call(`/admin/dev/assets/${HASH}`, {
      method: 'PUT',
      headers: { ...auth, 'content-type': 'image/png' },
      body: 'png-bytes',
    });
    const after = await call('/admin/dev/missing', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ hashes: [HASH] }),
    });
    expect(await after.json()).toEqual({ missing: [] });
    const refresh = await call('/admin/dev/missing', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ hashes: [HASH], refreshDays: -1 }),
    });
    expect(await refresh.json()).toEqual({ missing: [HASH] });

    const asset = await call(`/assets/dev/${HASH}`);
    expect(asset.status).toBe(200);
    expect(asset.headers.get('content-type')).toBe('image/png');
    expect(asset.headers.get('cache-control')).toContain('immutable');
    expect(await asset.text()).toBe('png-bytes');
    expect((await call(`/assets/prod/${HASH}`)).status).toBe(404);
  });

  it('sends the rollback directive and lists history newest first', async () => {
    const { call } = setup();
    const auth = { authorization: 'Bearer prod-token' };
    const path = '/admin/prod/records?channel=production&runtime-version=2.2.0&platform=ios';
    await call(path, { method: 'PUT', headers: auth, body: JSON.stringify(update) });
    const rollback = {
      kind: 'rollback',
      createdAt: '2026-12-09T06:00:00.000Z',
      message: 'Back to the built-in code',
      body: '{"type":"rollBackToEmbedded","parameters":{"commitTime":"2026-12-09T06:00:00.000Z"}}',
      signature: 'cm9sbA',
    };
    await call(path, { method: 'PUT', headers: auth, body: JSON.stringify(rollback) });

    const response = await call('/', {
      headers: {
        ...manifestHeaders('production', { 'expo-current-update-id': update.id }),
        'expo-runtime-version': '2.2.0',
      },
    });
    const body = await response.text();
    expect(body).toContain('name="directive"');
    expect(body).toContain('sig="cm9sbA"');

    const list = (await (await call(path, { headers: auth })).json()) as {
      latest: { kind: string };
      history: { kind: string }[];
    };
    expect(list.latest.kind).toBe('rollback');
    expect(list.history.map((record) => record.kind)).toEqual(['rollback', 'update']);
  });

  it('serves only the bucket this deploy binds', async () => {
    const env = {
      UPDATES_DEV: fakeBucket() as unknown as R2Bucket,
      PUBLISH_TOKEN_DEV: 'dev-token',
    };
    const call = (path: string, init?: RequestInit) =>
      worker.fetch(new Request(`https://updates-dev.utdining.app${path}`, init), env);
    expect((await call('/', { headers: manifestHeaders('production') })).status).toBe(404);
    expect((await call(`/assets/prod/${HASH}`)).status).toBe(404);
    const admin = await call('/admin/prod/missing', {
      method: 'POST',
      headers: { authorization: 'Bearer dev-token' },
      body: JSON.stringify({ hashes: [HASH] }),
    });
    expect(admin.status).toBe(404);
    expect((await call('/', { headers: manifestHeaders('staging') })).status).toBe(204);
  });

  it('rejects bad requests and unknown paths', async () => {
    const { call } = setup();
    expect((await call('/', { headers: { accept: 'application/json' } })).status).toBe(400);
    expect((await call('/health')).status).toBe(200);
    expect((await call('/assets/dev/not-a-hash')).status).toBe(404);
    expect((await call('/admin/other/missing', { method: 'POST' })).status).toBe(404);
    expect((await call('/', { method: 'POST' })).status).toBe(405);
  });
});
