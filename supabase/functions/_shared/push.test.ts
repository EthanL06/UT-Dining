import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import {
  EXPO_PUSH_URL,
  EXPO_RECEIPTS_URL,
  fetchReceipts,
  type OutgoingPush,
  RETRY_MAX_SECONDS,
  retryDelaySeconds,
  sendBatch,
  sendPush,
} from './push.ts';

const outgoing = (count: number, attempts = 1): OutgoingPush[] =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    to: `ExponentPushToken[t${i}]`,
    title: 'Hi',
    body: 'There',
    data: { redirect_url: '/x' },
    attempts,
  }));

const respond = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.test('sendBatch posts one request with every message and maps tickets back by position', async () => {
  const calls: { url: string; messages: Record<string, unknown>[] }[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    const messages = JSON.parse(String(init?.body));
    calls.push({ url: String(url), messages });
    return Promise.resolve(
      respond(200, {
        data: [
          { status: 'ok', id: 'ticket-1' },
          { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'slow down', details: { error: 'MessageRateExceeded' } },
        ],
      }),
    );
  };
  const outcomes = await sendBatch(outgoing(3), { fetchImpl });
  assertEquals(calls.length, 1);
  assertEquals(calls[0].url, EXPO_PUSH_URL);
  assertEquals(calls[0].messages[0], {
    to: 'ExponentPushToken[t0]',
    title: 'Hi',
    body: 'There',
    data: { redirect_url: '/x' },
    sound: 'default',
  });
  assertEquals(outcomes, [
    { id: 1, outcome: 'accepted', ticket_id: 'ticket-1', error: null },
    { id: 2, outcome: 'rejected', ticket_id: null, error: 'DeviceNotRegistered' },
    {
      id: 3,
      outcome: 'retry',
      ticket_id: null,
      error: 'MessageRateExceeded',
      retry_after_seconds: 10,
    },
  ]);
});

Deno.test('sendBatch retries the whole batch on 429 and honors Retry-After', async () => {
  const fetchImpl: typeof fetch = () =>
    Promise.resolve(respond(429, { errors: [{ code: 'RATE_LIMIT' }] }, { 'Retry-After': '7' }));
  const outcomes = await sendBatch(outgoing(2), { fetchImpl });
  assertEquals(
    outcomes.map((outcome) => [
      outcome.outcome,
      'retry_after_seconds' in outcome && outcome.retry_after_seconds,
    ]),
    [
      ['retry', 7],
      ['retry', 7],
    ],
  );
});

Deno.test('sendBatch retries on 5xx and network errors with a growing backoff', async () => {
  const serverError: typeof fetch = () => Promise.resolve(respond(503, {}));
  const [fromServer] = await sendBatch(outgoing(1, 3), { fetchImpl: serverError });
  assertEquals(fromServer.outcome, 'retry');
  assertEquals('retry_after_seconds' in fromServer && fromServer.retry_after_seconds, 40);

  const offline: typeof fetch = () => Promise.reject(new Error('connection reset'));
  const [fromNetwork] = await sendBatch(outgoing(1), { fetchImpl: offline });
  assertEquals(fromNetwork.outcome, 'retry');
  assertEquals(fromNetwork.error, 'connection reset');
});

Deno.test('sendBatch rejects the batch when Expo refuses the request itself', async () => {
  const fetchImpl: typeof fetch = () =>
    Promise.resolve(respond(400, { errors: [{ code: 'VALIDATION_ERROR' }] }));
  const outcomes = await sendBatch(outgoing(2), { fetchImpl });
  assertEquals(
    outcomes.map((outcome) => outcome.outcome),
    ['rejected', 'rejected'],
  );
});

Deno.test('retryDelaySeconds doubles from 10 s and stops at the cap', () => {
  assertEquals(
    [1, 2, 3, 4, 5].map((attempts) => retryDelaySeconds(attempts)),
    [10, 20, 40, 80, 160],
  );
  assertEquals(retryDelaySeconds(20), RETRY_MAX_SECONDS);
  assertEquals(retryDelaySeconds(1, '3600'), RETRY_MAX_SECONDS);
  assertEquals(retryDelaySeconds(2, 'soon'), 20);
});

Deno.test('sendPush splits tokens into batches of 100', async () => {
  const sizes: number[] = [];
  const fetchImpl: typeof fetch = (_url, init) => {
    const messages: unknown[] = JSON.parse(String(init?.body));
    sizes.push(messages.length);
    return Promise.resolve(respond(200, { data: messages.map(() => ({ status: 'ok', id: 'x' })) }));
  };
  const tokens = Array.from({ length: 250 }, (_, i) => `t${i}`);
  const outcomes = await sendPush(tokens, { title: 'a', body: 'b', data: {} }, { fetchImpl });
  assertEquals(
    sizes.sort((a, b) => b - a),
    [100, 100, 50],
  );
  assertEquals(outcomes.length, 250);
});

Deno.test('fetchReceipts maps receipts back to messages and skips ones Expo has not made yet', async () => {
  const requested: string[][] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    assertEquals(String(url), EXPO_RECEIPTS_URL);
    requested.push(JSON.parse(String(init?.body)).ids);
    return Promise.resolve(
      respond(200, {
        data: {
          a: { status: 'ok' },
          b: { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
        },
      }),
    );
  };
  const receipts = await fetchReceipts(
    [
      { id: 1, ticket_id: 'a' },
      { id: 2, ticket_id: 'b' },
      { id: 3, ticket_id: 'c' },
    ],
    { fetchImpl },
  );
  assertEquals(requested, [['a', 'b', 'c']]);
  assertEquals(receipts, [
    { id: 1, receipt: 'ok', error: null },
    { id: 2, receipt: 'error', error: 'DeviceNotRegistered' },
  ]);
});

Deno.test('fetchReceipts fails loudly when Expo refuses the request', async () => {
  const fetchImpl: typeof fetch = () => Promise.resolve(respond(500, {}));
  await assertRejects(() => fetchReceipts([{ id: 1, ticket_id: 'a' }], { fetchImpl }));
});
