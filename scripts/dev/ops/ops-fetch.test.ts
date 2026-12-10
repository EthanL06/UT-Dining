import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { fetchJson } from './ops-fetch.ts';

const realFetch = globalThis.fetch;

const answer = (status: number, body: string) => new Response(body, { status });

const queue = (responses: (Response | Error)[]) => {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string | URL | Request) => {
    calls.push(String(url));
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  return calls;
};

describe('fetchJson', () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('retries a busy service and returns the later answer', async () => {
    const calls = queue([
      answer(503, '{"code":"clickhouse_at_capacity"}'),
      answer(200, '{"results":[[42]]}'),
    ]);
    const result = await fetchJson('https://example.test/query', {}, [0, 0]);
    assert.deepEqual(result, { ok: true, data: { results: [[42]] } });
    assert.equal(calls.length, 2);
  });

  it('retries a network error', async () => {
    const calls = queue([new TypeError('fetch failed'), answer(200, '[]')]);
    const result = await fetchJson('https://example.test/query', {}, [0]);
    assert.deepEqual(result, { ok: true, data: [] });
    assert.equal(calls.length, 2);
  });

  it('gives up after every try and says how many it made', async () => {
    const calls = queue([answer(503, 'busy'), answer(502, 'bad'), answer(503, 'still busy')]);
    const result = await fetchJson('https://example.test/query', {}, [0, 0]);
    assert.deepEqual(result, { ok: false, detail: 'HTTP 503: still busy (failed 3 tries)' });
    assert.equal(calls.length, 3);
  });

  it('does not retry an auth error', async () => {
    const calls = queue([answer(401, 'bad token')]);
    const result = await fetchJson('https://example.test/query', {}, [0, 0]);
    assert.deepEqual(result, { ok: false, detail: 'HTTP 401: bad token' });
    assert.equal(calls.length, 1);
  });

  it('does not retry a body that is not JSON', async () => {
    const calls = queue([answer(200, '<html>')]);
    const result = await fetchJson('https://example.test/query', {}, [0, 0]);
    assert.equal(result.ok, false);
    assert.equal(calls.length, 1);
  });
});
