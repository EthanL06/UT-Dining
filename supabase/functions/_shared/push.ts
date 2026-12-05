export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
export const PUSH_BATCH_SIZE = 100;
export const RECEIPT_BATCH_SIZE = 300;
export const RETRY_BASE_SECONDS = 10;
export const RETRY_MAX_SECONDS = 600;

export interface PushContent {
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface OutgoingPush extends PushContent {
  id: number;
  to: string;
  attempts: number;
}

export type PushOutcome =
  | { id: number; outcome: 'accepted'; ticket_id: string | null; error: null }
  | { id: number; outcome: 'rejected'; ticket_id: null; error: string }
  | {
      id: number;
      outcome: 'retry';
      ticket_id: null;
      error: string;
      retry_after_seconds: number;
    };

export interface SendOptions {
  accessToken?: string;
  fetchImpl?: typeof fetch;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

interface ExpoReceipt {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

export const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

export const expoHeaders = (accessToken?: string) => {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return headers;
};

export const retryDelaySeconds = (attempts: number, retryAfter?: string | null) => {
  const fromHeader = Number(retryAfter);
  if (retryAfter && Number.isFinite(fromHeader) && fromHeader > 0) {
    return Math.min(Math.ceil(fromHeader), RETRY_MAX_SECONDS);
  }
  return Math.min(RETRY_BASE_SECONDS * 2 ** Math.max(attempts - 1, 0), RETRY_MAX_SECONDS);
};

const RETRYABLE_TICKET_ERRORS = new Set(['MessageRateExceeded']);

const retryAll = (batch: OutgoingPush[], error: string, retryAfter?: string | null) =>
  batch.map(
    (message): PushOutcome => ({
      id: message.id,
      outcome: 'retry',
      ticket_id: null,
      error,
      retry_after_seconds: retryDelaySeconds(message.attempts, retryAfter),
    }),
  );

const rejectAll = (batch: OutgoingPush[], error: string) =>
  batch.map(
    (message): PushOutcome => ({ id: message.id, outcome: 'rejected', ticket_id: null, error }),
  );

export const sendBatch = async (
  batch: OutgoingPush[],
  { accessToken, fetchImpl = fetch }: SendOptions,
): Promise<PushOutcome[]> => {
  if (batch.length === 0) return [];
  let response: Response;
  try {
    response = await fetchImpl(EXPO_PUSH_URL, {
      method: 'POST',
      headers: expoHeaders(accessToken),
      body: JSON.stringify(
        batch.map(({ to, title, body, data }) => ({ to, title, body, data, sound: 'default' })),
      ),
    });
  } catch (error) {
    return retryAll(batch, error instanceof Error ? error.message : String(error));
  }

  const payload = await response.json().catch(() => null);
  if (response.status === 429 || response.status >= 500) {
    return retryAll(batch, `Expo returned ${response.status}`, response.headers.get('retry-after'));
  }
  if (!response.ok || !Array.isArray(payload?.data) || payload.data.length !== batch.length) {
    const detail = JSON.stringify(payload?.errors ?? payload);
    return rejectAll(batch, `Expo returned ${response.status}: ${detail}`.slice(0, 500));
  }

  return (payload.data as ExpoTicket[]).map((ticket, index): PushOutcome => {
    const { id, attempts } = batch[index];
    if (ticket.status === 'ok') {
      return { id, outcome: 'accepted', ticket_id: ticket.id ?? null, error: null };
    }
    const error = ticket.details?.error ?? ticket.message ?? 'Expo rejected the message';
    if (RETRYABLE_TICKET_ERRORS.has(error)) {
      return {
        id,
        outcome: 'retry',
        ticket_id: null,
        error,
        retry_after_seconds: retryDelaySeconds(attempts),
      };
    }
    return { id, outcome: 'rejected', ticket_id: null, error };
  });
};

export interface ReceiptResult {
  id: number;
  receipt: 'ok' | 'error';
  error: string | null;
}

export const fetchReceipts = async (
  pending: { id: number; ticket_id: string }[],
  { accessToken, fetchImpl = fetch }: SendOptions,
): Promise<ReceiptResult[]> => {
  if (pending.length === 0) return [];
  const idByTicket = new Map(pending.map((row) => [row.ticket_id, row.id]));
  const response = await fetchImpl(EXPO_RECEIPTS_URL, {
    method: 'POST',
    headers: expoHeaders(accessToken),
    body: JSON.stringify({ ids: [...idByTicket.keys()] }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || typeof payload?.data !== 'object' || payload.data === null) {
    throw new Error(`Expo receipts returned ${response.status}`);
  }
  const results: ReceiptResult[] = [];
  for (const [ticketId, receipt] of Object.entries(payload.data as Record<string, ExpoReceipt>)) {
    const id = idByTicket.get(ticketId);
    if (id === undefined || !receipt) continue;
    results.push(
      receipt.status === 'ok'
        ? { id, receipt: 'ok', error: null }
        : {
            id,
            receipt: 'error',
            error: receipt.details?.error ?? receipt.message ?? 'Expo could not deliver it',
          },
    );
  }
  return results;
};

export const sendPush = async (
  tokens: string[],
  content: PushContent,
  options: SendOptions,
): Promise<PushOutcome[]> => {
  const outcomes = await Promise.all(
    chunk(
      tokens.map((to, index) => ({ ...content, id: index, to, attempts: 1 })),
      PUSH_BATCH_SIZE,
    ).map((batch) => sendBatch(batch, options)),
  );
  return outcomes.flat();
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
