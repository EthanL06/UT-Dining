import assert from 'node:assert/strict';
import test from 'node:test';
import { updatePreviewIndex } from './preview-index-fast.mjs';

const createMockSupabase = () => {
  const objects = new Map();
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push(`${method} ${url}`);
    if (url.startsWith('https://api.github.com/repos/')) {
      return {
        ok: true,
        status: 200,
        json: async () => [{ number: 490 }],
      };
    }
    if (url.includes('/storage/v1/object/list/')) {
      const names = [...objects.keys()]
        .filter((key) => key.startsWith('entries/'))
        .map((key) => ({ name: key.slice('entries/'.length) }));
      return { ok: true, status: 200, json: async () => names };
    }
    const pubMatch = url.match(/\/storage\/v1\/object\/public\/[^/]+\/(.+)$/);
    if (pubMatch && method === 'HEAD') {
      const exists = objects.has(pubMatch[1]);
      return { ok: exists, status: exists ? 200 : 404 };
    }
    const objMatch = url.match(/\/storage\/v1\/object\/[^/]+\/([^?]+)/);
    if (objMatch) {
      const key = objMatch[1];
      if (method === 'POST') {
        objects.set(key, init.body);
        return { ok: true, status: 200 };
      }
      if (method === 'DELETE') {
        objects.delete(key);
        return { ok: true, status: 200 };
      }
      if (method === 'GET') {
        const value = objects.get(key);
        if (value === undefined) return { ok: false, status: 404 };
        return { ok: true, status: 200, json: async () => JSON.parse(String(value)) };
      }
    }
    return { ok: false, status: 404 };
  };
  return { objects, calls, fetcher };
};

test('updatePreviewIndex refuses the production Supabase project', async () => {
  await assert.rejects(
    () =>
      updatePreviewIndex({
        mode: 'add',
        pr: 490,
        supabaseUrl: 'https://yrmylgizphirqqkzgbth.supabase.co',
        serviceKey: 'key',
      }),
    /refusing to write to the production/,
  );
});

test('updatePreviewIndex adds entry, generates missing QR, prunes closed PRs, and skips QR on repeat push', async () => {
  const mock = createMockSupabase();
  mock.objects.set(
    'entries/pr-99.json',
    JSON.stringify({ pr: 99, title: 'Closed', sha: 'old', updatedAt: '2026-01-01T00:00:00Z' }),
  );
  mock.objects.set('qr/pr-99.png', Buffer.from('old-qr'));

  let qrCalls = 0;
  const qrEncoder = () => {
    qrCalls += 1;
    return Buffer.from('fake-png');
  };

  const first = await updatePreviewIndex({
    mode: 'add',
    pr: 490,
    supabaseUrl: 'https://dev-proj.supabase.co',
    serviceKey: 'sb_secret_test',
    title: 'Fast preview',
    sha: 'abc1234',
    runtime: 'fp-1',
    buildUrl: 'https://expo.dev/b/1',
    updateUrl: 'https://updates-dev.utdining.app/channels/pr-490',
    ghToken: 'gh-tok',
    settleMs: 0,
    fetcher: mock.fetcher,
    qrEncoder,
  });

  assert.equal(qrCalls, 1);
  assert.equal(first.listedCount, 1);
  assert.equal(
    first.qrUrl,
    'https://dev-proj.supabase.co/storage/v1/object/public/qa-previews/qr/pr-490.png',
  );
  assert.equal(mock.objects.has('entries/pr-99.json'), false);
  assert.equal(mock.objects.has('qr/pr-99.png'), false);

  const index = JSON.parse(String(mock.objects.get('previews.json')));
  assert.equal(index.previews.length, 1);
  assert.equal(index.previews[0].pr, 490);
  assert.equal(index.previews[0].sha, 'abc1234');

  const second = await updatePreviewIndex({
    mode: 'add',
    pr: 490,
    supabaseUrl: 'https://dev-proj.supabase.co',
    serviceKey: 'sb_secret_test',
    title: 'Fast preview',
    sha: 'def5678',
    runtime: 'fp-1',
    ghToken: 'gh-tok',
    settleMs: 0,
    fetcher: mock.fetcher,
    qrEncoder,
  });
  assert.equal(qrCalls, 1);
  assert.equal(second.listedCount, 1);
});

test('updatePreviewIndex remove deletes entry and QR and updates previews.json', async () => {
  const mock = createMockSupabase();
  mock.objects.set(
    'entries/pr-490.json',
    JSON.stringify({ pr: 490, title: 'Open', sha: 'abc', updatedAt: '2026-01-01T00:00:00Z' }),
  );
  mock.objects.set('qr/pr-490.png', Buffer.from('qr'));

  const res = await updatePreviewIndex({
    mode: 'remove',
    pr: 490,
    supabaseUrl: 'https://dev-proj.supabase.co',
    serviceKey: 'sb_secret_test',
    settleMs: 0,
    fetcher: mock.fetcher,
  });

  assert.equal(res.qrUrl, '');
  assert.equal(res.listedCount, 0);
  assert.equal(mock.objects.has('entries/pr-490.json'), false);
  assert.equal(mock.objects.has('qr/pr-490.png'), false);
  const index = JSON.parse(String(mock.objects.get('previews.json')));
  assert.deepEqual(index.previews, []);
});
