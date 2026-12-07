export const EXCEPTION_EVENT = '$exception';
export const MAX_ERROR_REPORTS_PER_LAUNCH = 5;

const OFFLINE_ERRORS = [
  /network request failed/i,
  /failed to fetch/i,
  /internet connection appears to be offline/i,
  /network connection was lost/i,
  /request timed out/i,
  /aborterror/i,
];

const MAX_KEY_LENGTH = 300;

export interface ErrorReportContext {
  screen: string | null;
  updateId: string | null;
  updateChannel: string | null;
  runtimeVersion: string | null;
  embeddedLaunch: boolean;
  appVariant: 'production' | 'development';
}

export interface ReportableEvent {
  event: string;
  properties?: Record<string, unknown>;
}

interface ExceptionEntry {
  type?: unknown;
  value?: unknown;
}

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

const firstException = (properties: Record<string, unknown> | undefined): ExceptionEntry => {
  const list = properties?.$exception_list;
  if (!Array.isArray(list) || list.length === 0) return {};
  const [first] = list;
  return typeof first === 'object' && first !== null ? (first as ExceptionEntry) : {};
};

export const errorReportKey = (properties: Record<string, unknown> | undefined) => {
  const { type, value } = firstException(properties);
  const message = asText(value) || asText(properties?.$exception_message);
  return `${asText(type)}:${message}`.slice(0, MAX_KEY_LENGTH);
};

export const isOfflineError = (properties: Record<string, unknown> | undefined) => {
  const { type, value } = firstException(properties);
  const text = `${asText(type)} ${asText(value)} ${asText(properties?.$exception_message)}`;
  return OFFLINE_ERRORS.some((pattern) => pattern.test(text));
};

export const contextProperties = (context: ErrorReportContext) => ({
  screen: context.screen,
  update_id: context.updateId,
  update_channel: context.updateChannel,
  runtime_version: context.runtimeVersion,
  embedded_launch: context.embeddedLaunch,
  app_variant: context.appVariant,
});

export const createErrorReportFilter = (
  getContext: () => ErrorReportContext,
  maxPerLaunch = MAX_ERROR_REPORTS_PER_LAUNCH,
) => {
  const sent = new Set<string>();

  return <T extends ReportableEvent>(event: T): T | null => {
    if (event.event !== EXCEPTION_EVENT) return event;
    if (isOfflineError(event.properties)) return null;
    const key = errorReportKey(event.properties);
    if (sent.has(key) || sent.size >= maxPerLaunch) return null;
    sent.add(key);
    return {
      ...event,
      properties: { ...event.properties, ...contextProperties(getContext()) },
    };
  };
};
