import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import {
  broadcast,
  type DeviceStore,
  EXPO_RECEIPTS_URL,
  fetchPushTokens,
  findDeadTokens,
  pruneFromReceipts,
  sendMessages,
  sendPush,
} from './push.ts';

const memoryStore = (tokens: (string | null)[]) => {
  const rows = tokens.map((push_token) => ({ push_token }));
  const removed: string[][] = [];
  const pages: [number, number][] = [];
  const store: DeviceStore = {
    page: (from, to) => {
      pages.push([from, to]);
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
    },
    removeTokens: (list) => {
      removed.push(list);
      return Promise.resolve({ error: null });
    },
  };
  return { store, removed, pages };
};

const expoFetch =
  (ticketFor: (token: string) => Record<string, unknown>, calls: unknown[] = []): typeof fetch =>
  (_url, init) => {
    const messages: { to: string }[] = JSON.parse(String(init?.body));
    calls.push(messages);
    return Promise.resolve(
      new Response(JSON.stringify({ data: messages.map((message) => ticketFor(message.to)) }), {
        status: 200,
      }),
    );
  };

const content = { title: 'Hi', body: 'There', data: { redirect_url: '/x' } };

Deno.test('fetchPushTokens pages past 1,000 devices and drops empty and duplicate tokens', async () => {
  const tokens = Array.from({ length: 2500 }, (_, i) => `t${i}`);
  const { store, pages } = memoryStore([...tokens, null, 't1']);
  const result = await fetchPushTokens(store);
  assertEquals(result.length, 2500);
  assertEquals(pages, [
    [0, 999],
    [1000, 1999],
    [2000, 2999],
  ]);
});

Deno.test('sendPush batches 100 tokens per request and sends redirect_url', async () => {
  const calls: { to: string; data: Record<string, unknown> }[][] = [];
  const tokens = Array.from({ length: 250 }, (_, i) => `t${i}`);
  const { report } = await sendPush(tokens, content, {
    fetchImpl: expoFetch(() => ({ status: 'ok' }), calls),
  });
  assertEquals(
    calls.map((call) => call.length),
    [100, 100, 50],
  );
  assertEquals(calls[0][0].data.redirect_url, '/x');
  assertEquals(calls[0][0].to, 't0');
  assertEquals(report.accepted, 250);
});

Deno.test('broadcast removes tokens Expo reports as DeviceNotRegistered', async () => {
  const { store, removed } = memoryStore(['good', 'dead', 'bad']);
  const report = await broadcast(store, content, {
    fetchImpl: expoFetch((token) => {
      if (token === 'dead') {
        return { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } };
      }
      if (token === 'bad') return { status: 'error', message: 'MessageTooBig' };
      return { status: 'ok' };
    }),
  });
  assertEquals(report.accepted, 1);
  assertEquals(report.rejected, 2);
  assertEquals(report.removedTokens, 1);
  assertEquals(removed, [['dead']]);
  assertEquals(report.errors, ['MessageTooBig']);
});

Deno.test('a failed Expo request counts as a failed batch instead of success', async () => {
  const { store } = memoryStore(['a']);
  const report = await broadcast(store, content, {
    fetchImpl: () => Promise.resolve(new Response('nope', { status: 503 })),
  });
  assertEquals(report.accepted, 0);
  assertEquals(report.failedBatches, 1);
});

Deno.test('sendMessages sends each phone its own message and reports accepted tokens', async () => {
  const calls: { to: string; title: string }[][] = [];
  const { report, acceptedTokens, deadTokens } = await sendMessages(
    [
      { to: 'a', title: 'For a', body: 'x', data: {} },
      { to: 'b', title: 'For b', body: 'y', data: {} },
      { to: 'c', title: 'For c', body: 'z', data: {} },
    ],
    {
      fetchImpl: expoFetch(
        (token) =>
          token === 'c'
            ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
            : { status: 'ok' },
        calls,
      ),
    },
  );
  assertEquals(
    calls[0].map((message) => message.title),
    ['For a', 'For b', 'For c'],
  );
  assertEquals(acceptedTokens, ['a', 'b']);
  assertEquals(deadTokens, ['c']);
  assertEquals(report.accepted, 2);
});

const expoWithReceipts = (receiptFor: (token: string) => Record<string, unknown>) => {
  const receiptRequests: string[][] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    const body = JSON.parse(String(init?.body));
    if (String(url) === EXPO_RECEIPTS_URL) {
      receiptRequests.push(body.ids);
      const data = Object.fromEntries(
        (body.ids as string[]).map((id) => [id, receiptFor(id.replace('ticket-', ''))]),
      );
      return Promise.resolve(new Response(JSON.stringify({ data }), { status: 200 }));
    }
    const messages: { to: string }[] = body;
    return Promise.resolve(
      new Response(
        JSON.stringify({
          data: messages.map((message) => ({ status: 'ok', id: `ticket-${message.to}` })),
        }),
        { status: 200 },
      ),
    );
  };
  return { fetchImpl, receiptRequests };
};

const deadReceipt = { status: 'error', details: { error: 'DeviceNotRegistered' } };

Deno.test('sendPush returns a ticket per accepted message', async () => {
  const { fetchImpl } = expoWithReceipts(() => ({ status: 'ok' }));
  const { tickets } = await sendPush(['a', 'b'], content, { fetchImpl });
  assertEquals(tickets, [
    { id: 'ticket-a', token: 'a' },
    { id: 'ticket-b', token: 'b' },
  ]);
});

Deno.test('findDeadTokens reads receipts 1,000 at a time and keeps only DeviceNotRegistered', async () => {
  const tokens = Array.from({ length: 1500 }, (_, i) => `t${i}`);
  const { fetchImpl, receiptRequests } = expoWithReceipts((token) => {
    if (token === 't3' || token === 't1200') return deadReceipt;
    if (token === 't4') return { status: 'error', details: { error: 'MessageRateExceeded' } };
    return { status: 'ok' };
  });
  const dead = await findDeadTokens(
    tokens.map((token) => ({ id: `ticket-${token}`, token })),
    { fetchImpl },
  );
  assertEquals(
    receiptRequests.map((ids) => ids.length),
    [1000, 500],
  );
  assertEquals(dead.sort(), ['t1200', 't3']);
});

Deno.test('findDeadTokens skips receipts Expo has not made yet', async () => {
  const fetchImpl: typeof fetch = () =>
    Promise.resolve(new Response(JSON.stringify({ data: {} }), { status: 200 }));
  assertEquals(await findDeadTokens([{ id: 'ticket-a', token: 'a' }], { fetchImpl }), []);
});

Deno.test('findDeadTokens fails loudly when Expo refuses the request', async () => {
  const fetchImpl: typeof fetch = () => Promise.resolve(new Response('nope', { status: 500 }));
  await assertRejects(
    () => findDeadTokens([{ id: 'ticket-a', token: 'a' }], { fetchImpl }),
    Error,
    'Expo receipts returned 500',
  );
});

Deno.test('pruneFromReceipts waits, then removes tokens whose receipts say the app is gone', async () => {
  const { store, removed } = memoryStore(['a', 'b']);
  const { fetchImpl } = expoWithReceipts((token) =>
    token === 'b' ? deadReceipt : { status: 'ok' },
  );
  const waits: number[] = [];
  const count = await pruneFromReceipts(
    store,
    [
      { id: 'ticket-a', token: 'a' },
      { id: 'ticket-b', token: 'b' },
    ],
    {
      fetchImpl,
      delayMs: 5,
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
    },
  );
  assertEquals(waits, [5]);
  assertEquals(count, 1);
  assertEquals(removed, [['b']]);
});

Deno.test('broadcast hands the accepted tickets to a background receipt check', async () => {
  const { store, removed } = memoryStore(['a', 'b']);
  const { fetchImpl } = expoWithReceipts((token) =>
    token === 'a' ? deadReceipt : { status: 'ok' },
  );
  const tasks: Promise<unknown>[] = [];
  const report = await broadcast(store, content, {
    fetchImpl,
    sleep: () => Promise.resolve(),
    background: (task) => tasks.push(task),
  });
  assertEquals(report.accepted, 2);
  assertEquals(tasks.length, 1);
  await Promise.all(tasks);
  assertEquals(removed, [['a']]);
});
