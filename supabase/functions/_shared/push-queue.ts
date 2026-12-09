import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { log } from './log.ts';
import {
  chunk,
  fetchReceipts,
  type OutgoingPush,
  PUSH_BATCH_SIZE,
  type PushOutcome,
  RECEIPT_BATCH_SIZE,
  type ReceiptResult,
  type SendOptions,
  sendBatch,
} from './push.ts';

export const SEND_CONCURRENCY = 4;
export const ROUND_MS = 1000;
export const STOP_MARGIN_MS = 5000;
export const INLINE_BUDGET_MS = 40_000;
export const WORKER_BUDGET_MS = 60_000;
export const RECEIPT_MIN_AGE_SECONDS = 900;

export type PushJobKind = 'broadcast' | 'targeted' | 'favorite';

export interface QueuedPush {
  device_id: string | null;
  push_token: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface EnqueueRequest {
  kind: PushJobKind;
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
  notificationId?: string;
  deviceIds?: string[];
  messages?: QueuedPush[];
}

export interface JobSummary {
  job_id: string;
  status: 'queued' | 'sending' | 'done';
  total: number;
  accepted: number;
  rejected: number;
  failed: number;
  pending: number;
  removed_tokens: number;
  errors: string[];
}

interface ClaimedRow {
  id: number;
  job_id: string;
  push_token: string;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  attempts: number;
}

export interface PushQueue {
  enqueue: (request: EnqueueRequest) => Promise<{ job_id: string; total: number }>;
  claim: (limit: number) => Promise<OutgoingPush[]>;
  record: (outcomes: PushOutcome[]) => Promise<void>;
  pendingReceipts: (limit: number) => Promise<{ id: number; ticket_id: string }[]>;
  recordReceipts: (checked: number[], receipts: ReceiptResult[]) => Promise<void>;
  summary: (jobId: string) => Promise<JobSummary>;
  kick: () => Promise<void>;
}

const unwrap = <T>(label: string, result: { data: T; error: { message: string } | null }): T => {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
};

export const createPushQueue = (supabase: SupabaseClient): PushQueue => ({
  enqueue: async (request) =>
    unwrap(
      'Failed to queue the push',
      await supabase.rpc('enqueue_push_job', {
        p_kind: request.kind,
        p_title: request.title ?? null,
        p_body: request.body ?? null,
        p_data: request.data ?? {},
        p_notification_id: request.notificationId ?? null,
        p_device_ids: request.deviceIds ?? null,
        p_messages: request.messages ?? null,
      }),
    ) as { job_id: string; total: number },
  claim: async (limit) => {
    const rows = unwrap(
      'Failed to claim queued pushes',
      await supabase.rpc('claim_push_messages', { p_limit: limit }),
    ) as ClaimedRow[] | null;
    return (rows ?? []).map((row) => ({
      id: Number(row.id),
      to: row.push_token,
      title: row.title ?? '',
      body: row.body ?? '',
      data: row.data ?? {},
      attempts: row.attempts,
    }));
  },
  record: async (outcomes) => {
    if (outcomes.length === 0) return;
    unwrap(
      'Failed to record push results',
      await supabase.rpc('record_push_results', { p_results: outcomes }),
    );
  },
  pendingReceipts: async (limit) =>
    (
      (unwrap(
        'Failed to read pending receipts',
        await supabase.rpc('pending_push_receipts', {
          p_limit: limit,
          p_min_age_seconds: RECEIPT_MIN_AGE_SECONDS,
        }),
      ) as { id: number; ticket_id: string }[] | null) ?? []
    ).map((row) => ({ id: Number(row.id), ticket_id: row.ticket_id })),
  recordReceipts: async (checked, receipts) => {
    unwrap(
      'Failed to record push receipts',
      await supabase.rpc('record_push_receipts', { p_checked: checked, p_receipts: receipts }),
    );
  },
  summary: async (jobId) =>
    unwrap(
      'Failed to read the push job',
      await supabase.rpc('push_job_summary', { p_job_id: jobId }),
    ) as JobSummary,
  kick: async () => {
    unwrap('Failed to start the push worker', await supabase.rpc('kick_push_worker'));
  },
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface DrainOptions extends SendOptions {
  deadline: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
  concurrency?: number;
  roundMs?: number;
}

export interface DrainResult {
  claimed: number;
  accepted: number;
  rejected: number;
  retried: number;
  stoppedEarly: boolean;
}

export const drain = async (queue: PushQueue, options: DrainOptions): Promise<DrainResult> => {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? wait;
  const concurrency = options.concurrency ?? SEND_CONCURRENCY;
  const roundMs = options.roundMs ?? ROUND_MS;
  const result: DrainResult = {
    claimed: 0,
    accepted: 0,
    rejected: 0,
    retried: 0,
    stoppedEarly: false,
  };

  while (true) {
    if (now() >= options.deadline - STOP_MARGIN_MS) {
      result.stoppedEarly = true;
      return result;
    }
    const started = now();
    const claimed = await queue.claim(concurrency * PUSH_BATCH_SIZE);
    if (claimed.length === 0) return result;
    result.claimed += claimed.length;

    const outcomes = (
      await Promise.all(chunk(claimed, PUSH_BATCH_SIZE).map((batch) => sendBatch(batch, options)))
    ).flat();
    await queue.record(outcomes);
    for (const outcome of outcomes) {
      if (outcome.outcome === 'accepted') result.accepted += 1;
      else if (outcome.outcome === 'rejected') result.rejected += 1;
      else result.retried += 1;
    }

    const elapsed = now() - started;
    if (elapsed < roundMs) await sleep(roundMs - elapsed);
  }
};

export const checkReceipts = async (
  queue: PushQueue,
  options: SendOptions & { deadline: number; now?: () => number },
) => {
  const now = options.now ?? Date.now;
  let checked = 0;
  let errors = 0;
  while (now() < options.deadline - STOP_MARGIN_MS) {
    const pending = await queue.pendingReceipts(RECEIPT_BATCH_SIZE);
    if (pending.length === 0) break;
    const receipts = await fetchReceipts(pending, options);
    await queue.recordReceipts(
      pending.map((row) => row.id),
      receipts,
    );
    checked += pending.length;
    errors += receipts.filter((receipt) => receipt.receipt === 'error').length;
  }
  return { checked, errors };
};

export const sendJob = async (
  queue: PushQueue,
  request: EnqueueRequest,
  options: SendOptions & {
    budgetMs?: number;
    now?: () => number;
    sleep?: (ms: number) => Promise<unknown>;
    afterEnqueue?: (job: { job_id: string; total: number }) => Promise<void>;
  },
): Promise<JobSummary> => {
  const now = options.now ?? Date.now;
  const deadline = now() + (options.budgetMs ?? INLINE_BUDGET_MS);
  const job = await queue.enqueue(request);
  if (options.afterEnqueue) await options.afterEnqueue(job);
  if (job.total > 0) await drainThenHandOff(queue, { ...options, deadline });
  return queue.summary(job.job_id);
};

export const drainThenHandOff = async (queue: PushQueue, options: DrainOptions) => {
  const result = await drain(queue, options);
  if (result.stoppedEarly) {
    await queue.kick().catch((error) => log.error('Failed to start the push worker:', error));
  }
  return result;
};

export interface PushReport {
  jobId: string;
  status: JobSummary['status'];
  recipients: number;
  accepted: number;
  rejected: number;
  failed: number;
  pending: number;
  removedTokens: number;
  errors: string[];
}

export const toReport = (summary: JobSummary): PushReport => ({
  jobId: summary.job_id,
  status: summary.status,
  recipients: summary.total,
  accepted: summary.accepted,
  rejected: summary.rejected,
  failed: summary.failed,
  pending: summary.pending,
  removedTokens: summary.removed_tokens,
  errors: (summary.errors ?? []).slice(0, 20),
});
