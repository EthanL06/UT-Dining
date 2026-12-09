const MAX_LENGTH = 500;
const DETAIL_KEYS = ['code', 'status', 'details', 'hint', 'name'] as const;

export interface ErrorDetails {
  message: string;
  code?: string;
  status?: string;
  details?: string;
  hint?: string;
  name?: string;
}

const text = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value.length > 0 ? value.slice(0, MAX_LENGTH) : undefined;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
};

const stringify = (value: unknown): string => {
  try {
    const json = JSON.stringify(value);
    return json && json !== '{}' ? json.slice(0, MAX_LENGTH) : '';
  } catch {
    return '';
  }
};

export const describeError = (value: unknown): ErrorDetails => {
  if (value === null || value === undefined) return { message: 'Unknown error' };
  if (typeof value !== 'object') return { message: String(value).slice(0, MAX_LENGTH) };
  const record = value as Record<string, unknown>;
  const details: ErrorDetails = { message: '' };
  for (const key of DETAIL_KEYS) {
    const found = text(record[key]);
    if (found !== undefined) details[key] = found;
  }
  const message =
    text(record.message) ??
    text(record.error_description) ??
    text(record.error) ??
    ([details.code, details.details, details.hint].filter(Boolean).join(' ') ||
      stringify(value) ||
      (value instanceof Error ? value.name : 'Unknown error'));
  details.message = message;
  if (details.name === 'Error') delete details.name;
  return details;
};

export const errorProperties = (details: ErrorDetails): Record<string, string> => {
  const properties: Record<string, string> = {};
  for (const key of DETAIL_KEYS) {
    const found = details[key];
    if (found !== undefined) properties[`error_${key}`] = found;
  }
  return properties;
};

export const toError = (value: unknown): Error => {
  if (value instanceof Error && value.message.length > 0) return value;
  const error = new Error(describeError(value).message);
  if (value instanceof Error && value.stack) error.stack = value.stack;
  return error;
};

export const contextText = (context: Record<string, unknown> | undefined): string | undefined => {
  if (!context) return undefined;
  const readable = Object.fromEntries(
    Object.entries(context).map(([key, value]) => [
      key,
      value instanceof Error || (typeof value === 'object' && value !== null && 'message' in value)
        ? describeError(value).message
        : value,
    ]),
  );
  return stringify(readable) || undefined;
};
