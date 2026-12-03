import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2.120.0';
import { log } from './log.ts';

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
export const PUSH_BATCH_SIZE = 100;
export const RECEIPT_BATCH_SIZE = 1000;
export const RECEIPT_DELAY_MS = 60_000;
export const DEVICE_PAGE_SIZE = 1000;

export interface PushContent {
  title: string;
  body: string;
  data: Record<string, unknown>;
}

interface PageResult {
  data: { push_token: string | null }[] | null;
  error: { message: string } | null;
}

interface DeleteResult {
  error: { message: string } | null;
}

export interface DeviceStore {
  page: (from: number, to: number) => PromiseLike<PageResult>;
  removeTokens: (tokens: string[]) => PromiseLike<DeleteResult>;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

interface ExpoReceipt {
  status: 'ok' | 'error';
  details?: { error?: string };
}

export interface PushTicket {
  id: string;
  token: string;
}

export interface SendOptions {
  accessToken?: string;
  fetchImpl?: typeof fetch;
}

export interface PushReport {
  recipients: number;
  accepted: number;
  rejected: number;
  failedBatches: number;
  removedTokens: number;
  errors: string[];
}

export const createDeviceStore = (supabase: SupabaseClient): DeviceStore => ({
  page: (from, to) =>
    supabase.from('user_devices').select('push_token').order('device_id').range(from, to),
  removeTokens: (tokens) => supabase.from('user_devices').delete().in('push_token', tokens),
});

export const fetchPushTokens = async (store: DeviceStore): Promise<string[]> => {
  const tokens = new Set<string>();
  for (let from = 0; ; from += DEVICE_PAGE_SIZE) {
    const { data, error } = await store.page(from, from + DEVICE_PAGE_SIZE - 1);
    if (error) throw new Error(`Failed to fetch user devices: ${error.message}`);
    const rows = data ?? [];
    for (const row of rows) {
      if (row.push_token) tokens.add(row.push_token);
    }
    if (rows.length < DEVICE_PAGE_SIZE) break;
  }
  return [...tokens];
};

const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

export interface PushMessage extends PushContent {
  to: string;
}

const expoHeaders = (accessToken?: string) => {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return headers;
};

export const sendMessages = async (
  messages: PushMessage[],
  { accessToken, fetchImpl = fetch }: SendOptions,
): Promise<{
  report: PushReport;
  deadTokens: string[];
  acceptedTokens: string[];
  tickets: PushTicket[];
}> => {
  const report: PushReport = {
    recipients: messages.length,
    accepted: 0,
    rejected: 0,
    failedBatches: 0,
    removedTokens: 0,
    errors: [],
  };
  const deadTokens: string[] = [];
  const acceptedTokens: string[] = [];
  const tickets: PushTicket[] = [];
  const headers = expoHeaders(accessToken);

  await Promise.all(
    chunk(messages, PUSH_BATCH_SIZE).map(async (batch) => {
      try {
        const response = await fetchImpl(EXPO_PUSH_URL, {
          method: 'POST',
          headers,
          body: JSON.stringify(batch.map((message) => ({ sound: 'default', ...message }))),
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(payload?.data)) {
          report.failedBatches += 1;
          report.errors.push(
            `Expo returned ${response.status}: ${JSON.stringify(payload?.errors ?? payload)}`,
          );
          return;
        }
        (payload.data as ExpoTicket[]).forEach((ticket, index) => {
          const token = batch[index].to;
          if (ticket.status === 'ok') {
            report.accepted += 1;
            acceptedTokens.push(token);
            if (ticket.id) tickets.push({ id: ticket.id, token });
            return;
          }
          report.rejected += 1;
          if (ticket.details?.error === 'DeviceNotRegistered') deadTokens.push(token);
          else if (ticket.message) report.errors.push(ticket.message);
        });
      } catch (error) {
        report.failedBatches += 1;
        report.errors.push(error instanceof Error ? error.message : String(error));
      }
    }),
  );

  report.errors = [...new Set(report.errors)].slice(0, 20);
  return { report, deadTokens, acceptedTokens, tickets };
};

export const sendPush = async (
  tokens: string[],
  content: PushContent,
  options: SendOptions,
): Promise<{ report: PushReport; deadTokens: string[]; tickets: PushTicket[] }> => {
  const { report, deadTokens, tickets } = await sendMessages(
    tokens.map((to) => ({ to, ...content })),
    options,
  );
  return { report, deadTokens, tickets };
};

export const findDeadTokens = async (
  tickets: PushTicket[],
  { accessToken, fetchImpl = fetch }: SendOptions,
): Promise<string[]> => {
  const tokenById = new Map(tickets.map((ticket) => [ticket.id, ticket.token]));
  const dead = new Set<string>();
  for (const ids of chunk([...tokenById.keys()], RECEIPT_BATCH_SIZE)) {
    const response = await fetchImpl(EXPO_RECEIPTS_URL, {
      method: 'POST',
      headers: expoHeaders(accessToken),
      body: JSON.stringify({ ids }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || typeof payload?.data !== 'object' || payload.data === null) {
      throw new Error(`Expo receipts returned ${response.status}`);
    }
    for (const [id, receipt] of Object.entries(payload.data as Record<string, ExpoReceipt>)) {
      const token = tokenById.get(id);
      if (
        token &&
        receipt?.status === 'error' &&
        receipt.details?.error === 'DeviceNotRegistered'
      ) {
        dead.add(token);
      }
    }
  }
  return [...dead];
};

export const pruneDeadTokens = async (store: DeviceStore, deadTokens: string[]) => {
  let removed = 0;
  for (const tokens of chunk(deadTokens, PUSH_BATCH_SIZE)) {
    const { error } = await store.removeTokens(tokens);
    if (error) throw new Error(`Failed to remove dead push tokens: ${error.message}`);
    removed += tokens.length;
  }
  return removed;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type ReceiptOptions = SendOptions & {
  delayMs?: number;
  sleep?: (ms: number) => Promise<unknown>;
};

export const pruneFromReceipts = async (
  store: DeviceStore,
  tickets: PushTicket[],
  options: ReceiptOptions,
): Promise<number> => {
  if (tickets.length === 0) return 0;
  await (options.sleep ?? wait)(options.delayMs ?? RECEIPT_DELAY_MS);
  const dead = await findDeadTokens(tickets, options);
  const removed = dead.length > 0 ? await pruneDeadTokens(store, dead) : 0;
  log.info('Push receipts checked:', JSON.stringify({ tickets: tickets.length, removed }));
  return removed;
};

type Background = (task: Promise<unknown>) => void;

export const inBackground: Background = (task) => {
  const guarded = task.catch((error) => log.error('Push receipt check failed:', error));
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil: (task: Promise<unknown>) => void } })
    .EdgeRuntime;
  runtime?.waitUntil(guarded);
};

export const checkReceiptsLater = (
  store: DeviceStore,
  tickets: PushTicket[],
  options: ReceiptOptions,
  background: Background = inBackground,
) => {
  if (tickets.length > 0) background(pruneFromReceipts(store, tickets, options));
};

export const broadcast = async (
  store: DeviceStore,
  content: PushContent,
  options: ReceiptOptions & { background?: Background },
): Promise<PushReport> => {
  const tokens = await fetchPushTokens(store);
  const { report, deadTokens, tickets } = await sendPush(tokens, content, options);
  checkReceiptsLater(store, tickets, options, options.background);
  if (deadTokens.length > 0) {
    try {
      report.removedTokens = await pruneDeadTokens(store, deadTokens);
    } catch (error) {
      report.errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return report;
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
