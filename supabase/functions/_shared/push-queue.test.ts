import { assertEquals } from 'jsr:@std/assert@1';
import type { OutgoingPush, PushOutcome, ReceiptResult } from './push.ts';
import {
  checkReceipts,
  drain,
  type JobSummary,
  type PushQueue,
  STOP_MARGIN_MS,
  sendJob,
} from './push-queue.ts';

interface Row {
  id: number;
  to: string;
  status: 'queued' | 'sending' | 'accepted' | 'rejected' | 'failed';
  attempts: number;
  dueAt: number;
  ticket: string | null;
  receipt: ReceiptResult['receipt'] | null;
}

const memoryQueue = (clock: { now: number }, maxAttempts = 5) => {
  const rows: Row[] = [];
  const claims: number[] = [];
  let kicks = 0;
  let receiptCalls = 0;
  const queue: PushQueue = {
    enqueue: (request) => {
      const tokens =
        request.messages?.map((message) => message.push_token) ?? request.deviceIds ?? [];
      for (const to of tokens) {
        rows.push({
          id: rows.length + 1,
          to,
          status: 'queued',
          attempts: 0,
          dueAt: clock.now,
          ticket: null,
          receipt: null,
        });
      }
      return Promise.resolve({ job_id: 'job', total: tokens.length });
    },
    claim: (limit) => {
      const picked = rows
        .filter((row) => row.status === 'queued' && row.dueAt <= clock.now)
        .slice(0, limit);
      claims.push(picked.length);
      for (const row of picked) {
        row.status = 'sending';
        row.attempts += 1;
      }
      return Promise.resolve(
        picked.map(
          (row): OutgoingPush => ({
            id: row.id,
            to: row.to,
            title: 't',
            body: 'b',
            data: {},
            attempts: row.attempts,
          }),
        ),
      );
    },
    record: (outcomes: PushOutcome[]) => {
      for (const outcome of outcomes) {
        const row = rows[outcome.id - 1];
        if (outcome.outcome === 'accepted') {
          row.status = 'accepted';
          row.ticket = outcome.ticket_id;
        } else if (outcome.outcome === 'rejected') row.status = 'rejected';
        else if (row.attempts >= maxAttempts) row.status = 'failed';
        else {
          row.status = 'queued';
          row.dueAt = clock.now + outcome.retry_after_seconds * 1000;
        }
      }
      return Promise.resolve();
    },
    pendingReceipts: (limit) => {
      receiptCalls += 1;
      return Promise.resolve(
        rows
          .filter((row) => row.status === 'accepted' && row.ticket && row.receipt === null)
          .slice(0, limit)
          .map((row) => ({ id: row.id, ticket_id: row.ticket ?? '' })),
      );
    },
    recordReceipts: (_checked, receipts) => {
      for (const receipt of receipts) rows[receipt.id - 1].receipt = receipt.receipt;
      return Promise.resolve();
    },
    summary: (jobId): Promise<JobSummary> =>
      Promise.resolve({
        job_id: jobId,
        status: rows.some((row) => row.status === 'queued' || row.status === 'sending')
          ? 'sending'
          : 'done',
        total: rows.length,
        accepted: rows.filter((row) => row.status === 'accepted').length,
        rejected: rows.filter((row) => row.status === 'rejected').length,
        failed: rows.filter((row) => row.status === 'failed').length,
        pending: rows.filter((row) => row.status === 'queued' || row.status === 'sending').length,
        removed_tokens: 0,
        errors: [],
      }),
    kick: () => {
      kicks += 1;
      return Promise.resolve();
    },
  };
  return { queue, rows, claims, kicks: () => kicks, receiptCalls: () => receiptCalls };
};

const expo =
  (ticket: (to: string) => Record<string, unknown>, sizes: number[] = []): typeof fetch =>
  (_url, init) => {
    const messages: { to: string }[] = JSON.parse(String(init?.body));
    sizes.push(messages.length);
    return Promise.resolve(
      new Response(JSON.stringify({ data: messages.map((message) => ticket(message.to)) })),
    );
  };

const tokens = (count: number) => Array.from({ length: count }, (_, i) => `t${i}`);

Deno.test('drain sends 400 per round in batches of 100 and waits out the rest of each second', async () => {
  const clock = { now: 0 };
  const { queue, rows, claims } = memoryQueue(clock);
  await queue.enqueue({ kind: 'broadcast', deviceIds: tokens(950) });
  const sizes: number[] = [];
  const sleeps: number[] = [];
  const result = await drain(queue, {
    deadline: 120_000,
    now: () => clock.now,
    sleep: (ms) => {
      sleeps.push(ms);
      clock.now += ms;
      return Promise.resolve();
    },
    fetchImpl: expo(() => ({ status: 'ok', id: 'x' }), sizes),
  });
  assertEquals(claims, [400, 400, 150, 0]);
  assertEquals(sizes.length, 10);
  assertEquals(Math.max(...sizes), 100);
  assertEquals(sleeps, [1000, 1000, 1000]);
  assertEquals(result.accepted, 950);
  assertEquals(result.stoppedEarly, false);
  assertEquals(
    rows.every((row) => row.status === 'accepted'),
    true,
  );
});

Deno.test('drain stops before the deadline and reports that work is left', async () => {
  const clock = { now: 0 };
  const { queue, rows } = memoryQueue(clock);
  await queue.enqueue({ kind: 'broadcast', deviceIds: tokens(2000) });
  const result = await drain(queue, {
    deadline: STOP_MARGIN_MS + 2500,
    now: () => clock.now,
    sleep: (ms) => {
      clock.now += ms;
      return Promise.resolve();
    },
    fetchImpl: expo(() => ({ status: 'ok', id: 'x' })),
  });
  assertEquals(result.stoppedEarly, true);
  assertEquals(result.accepted, 1200);
  assertEquals(rows.filter((row) => row.status === 'queued').length, 800);
});

Deno.test('a failed batch is retried later, not lost, and gives up after the last attempt', async () => {
  const clock = { now: 0 };
  const { queue, rows } = memoryQueue(clock, 3);
  await queue.enqueue({ kind: 'targeted', deviceIds: ['a'] });
  const down: typeof fetch = () => Promise.resolve(new Response('{}', { status: 502 }));
  const options = {
    deadline: Number.POSITIVE_INFINITY,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
    fetchImpl: down,
  };

  await drain(queue, options);
  assertEquals(rows[0].status, 'queued');
  assertEquals(rows[0].dueAt, 10_000);

  clock.now = 10_000;
  await drain(queue, options);
  assertEquals(rows[0].dueAt, 30_000);

  clock.now = 30_000;
  await drain(queue, options);
  assertEquals(rows[0].status, 'failed');
});

Deno.test('a retry that succeeds later counts as delivered', async () => {
  const clock = { now: 0 };
  const { queue, rows } = memoryQueue(clock);
  await queue.enqueue({ kind: 'broadcast', deviceIds: ['a', 'b'] });
  let calls = 0;
  const flaky: typeof fetch = (input, init) => {
    calls += 1;
    if (calls === 1) return Promise.reject(new Error('timeout'));
    return expo(() => ({ status: 'ok', id: 'x' }))(input, init);
  };
  const options = {
    deadline: Number.POSITIVE_INFINITY,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
    fetchImpl: flaky,
  };
  await drain(queue, options);
  clock.now = 60_000;
  await drain(queue, options);
  assertEquals(
    rows.map((row) => row.status),
    ['accepted', 'accepted'],
  );
});

Deno.test('sendJob drains inline and hands the rest to the worker when time runs out', async () => {
  const clock = { now: 0 };
  const { queue, kicks } = memoryQueue(clock);
  const enqueued: number[] = [];
  const summary = await sendJob(
    queue,
    { kind: 'broadcast', deviceIds: tokens(1000) },
    {
      budgetMs: STOP_MARGIN_MS + 1500,
      now: () => clock.now,
      sleep: (ms) => {
        clock.now += ms;
        return Promise.resolve();
      },
      fetchImpl: expo(() => ({ status: 'ok', id: 'x' })),
      afterEnqueue: (job) => {
        enqueued.push(job.total);
        return Promise.resolve();
      },
    },
  );
  assertEquals(enqueued, [1000]);
  assertEquals(summary.accepted, 800);
  assertEquals(summary.pending, 200);
  assertEquals(kicks(), 1);
});

Deno.test('sendJob with nobody to send to skips sending', async () => {
  const clock = { now: 0 };
  const { queue, claims, kicks } = memoryQueue(clock);
  const summary = await sendJob(queue, { kind: 'targeted', deviceIds: [] }, { now: () => 0 });
  assertEquals(summary.total, 0);
  assertEquals(claims, []);
  assertEquals(kicks(), 0);
});

Deno.test('checkReceipts records receipts until none are left', async () => {
  const clock = { now: 0 };
  const { queue, rows } = memoryQueue(clock);
  await queue.enqueue({ kind: 'broadcast', deviceIds: tokens(450) });
  await drain(queue, {
    deadline: Number.POSITIVE_INFINITY,
    now: () => clock.now,
    sleep: () => Promise.resolve(),
    fetchImpl: expo((to) => ({ status: 'ok', id: `ticket-${to}` })),
  });
  const receiptsFetch: typeof fetch = (_url, init) => {
    const ids: string[] = JSON.parse(String(init?.body)).ids;
    const data = Object.fromEntries(
      ids.map((id) => [
        id,
        id === 'ticket-t7'
          ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
          : { status: 'ok' },
      ]),
    );
    return Promise.resolve(new Response(JSON.stringify({ data })));
  };
  const result = await checkReceipts(queue, {
    deadline: Number.POSITIVE_INFINITY,
    now: () => clock.now,
    fetchImpl: receiptsFetch,
  });
  assertEquals(result, { checked: 450, errors: 1 });
  assertEquals(rows[7].receipt, 'error');
  assertEquals(rows.filter((row) => row.receipt === 'ok').length, 449);
});
