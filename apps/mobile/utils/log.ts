import { posthogClient } from '~/services/analytics/posthog';
import { currentScreen } from '~/services/analytics/screen';
import { isDevVariant } from '~/utils/appVariant';
import { contextText, describeError, errorProperties, toError } from '~/utils/describeError';

type Context = Record<string, unknown>;
const DEV_LOG_EVENT = 'dev_log';
const MAX_DEV_LOGS_PER_LAUNCH = 100;
let devLogsSent = 0;

const sendDevWarning = (message: string, context?: Context) => {
  if (!isDevVariant || !posthogClient || devLogsSent >= MAX_DEV_LOGS_PER_LAUNCH) return;
  devLogsSent += 1;
  posthogClient.capture(DEV_LOG_EVENT, {
    level: 'warn',
    message,
    context: contextText(context) ?? null,
    screen: currentScreen(),
    app_variant: 'development',
  });
};

export const log = {
  debug: (message: string, context?: Context) => {
    if (__DEV__) console.log(message, context ?? '');
  },
  warn: (message: string, context?: Context) => {
    if (__DEV__) console.warn(message, context ?? '');
    sendDevWarning(message, context);
  },
  error: (message: string, error?: unknown, context?: Context) => {
    if (__DEV__) console.error(message, error ?? '', context ?? '');
    const details = error === undefined ? undefined : describeError(error);
    posthogClient?.captureException(toError(error ?? message), {
      message,
      ...(details ? errorProperties(details) : {}),
      ...context,
      ...(isDevVariant ? { context: contextText(context) ?? null } : {}),
    });
  },
};
