import { posthogClient } from '~/services/analytics/posthog';

type Context = Record<string, unknown>;

const messageOf = (value: unknown) => {
  if (typeof value === 'object' && value !== null && 'message' in value) {
    const { message } = value;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return String(value);
};

const toError = (value: unknown) => (value instanceof Error ? value : new Error(messageOf(value)));

export const log = {
  debug: (message: string, context?: Context) => {
    if (__DEV__) console.log(message, context ?? '');
  },
  warn: (message: string, context?: Context) => {
    if (__DEV__) console.warn(message, context ?? '');
  },
  error: (message: string, error?: unknown, context?: Context) => {
    if (__DEV__) console.error(message, error ?? '', context ?? '');
    posthogClient?.captureException(toError(error ?? message), { message, ...context });
  },
};
