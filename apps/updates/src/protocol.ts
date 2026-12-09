export type Platform = 'ios' | 'android';
export type Bucket = 'prod' | 'dev';

export const PRODUCTION_CHANNEL = 'production';
export const SIGNATURE_KEY_ID = 'main';

export type StoredUpdate = {
  kind: 'update';
  id: string;
  createdAt: string;
  message: string;
  gitCommit: string | null;
  body: string;
  signature: string;
};

export type StoredRollback = {
  kind: 'rollback';
  createdAt: string;
  message: string;
  gitCommit: string | null;
  body: string;
  signature: string;
};

export type StoredRecord = StoredUpdate | StoredRollback;

export type ChannelSummary = {
  channel: string;
  runtimeVersion: string;
  platform: Platform;
  kind: StoredRecord['kind'];
  id: string | null;
  createdAt: string;
  message: string;
  gitCommit: string | null;
};

export type ManifestRequest = {
  platform: Platform;
  runtimeVersion: string;
  channel: string;
  currentUpdateId: string | null;
  embeddedUpdateId: string | null;
  failedUpdateIds: string[];
};

export type ParsedRequest =
  | { kind: 'ok'; request: ManifestRequest }
  | { kind: 'error'; status: 400 | 406; message: string };

export type Reply =
  | { kind: 'none' }
  | { kind: 'manifest'; record: StoredUpdate }
  | { kind: 'directive'; record: StoredRollback };

const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,128}$/;
const HASH = /^[A-Za-z0-9_-]{43}$/;

export const isSafeSegment = (value: string) =>
  SAFE_SEGMENT.test(value) && value !== '.' && value !== '..';

export const isAssetHash = (value: string) => HASH.test(value);

export const bucketForChannel = (channel: string): Bucket =>
  channel === PRODUCTION_CHANNEL ? 'prod' : 'dev';

export const latestKey = (channel: string, runtimeVersion: string, platform: Platform) =>
  `latest/${channel}/${runtimeVersion}/${platform}.json`;

export const historyPrefix = (channel: string, runtimeVersion: string, platform: Platform) =>
  `history/${channel}/${runtimeVersion}/${platform}/`;

export const historyKey = (
  channel: string,
  runtimeVersion: string,
  platform: Platform,
  record: StoredRecord,
) =>
  `${historyPrefix(channel, runtimeVersion, platform)}${record.createdAt.replaceAll(':', '')}-${
    record.kind === 'update' ? record.id : 'rollback'
  }.json`;

export const assetKey = (hash: string) => `assets/${hash}`;

export const channelKey = (channel: string) => `channels/${channel}.json`;

export const channelSummary = (
  channel: string,
  runtimeVersion: string,
  platform: Platform,
  record: StoredRecord,
): ChannelSummary => ({
  channel,
  runtimeVersion,
  platform,
  kind: record.kind,
  id: record.kind === 'update' ? record.id : null,
  createdAt: record.createdAt,
  message: record.message,
  gitCommit: record.gitCommit,
});

const parsePlatform = (value: string | null): Platform | null =>
  value === 'ios' || value === 'android' ? value : null;

const acceptsMultipart = (accept: string | null) => {
  if (!accept) return true;
  return accept
    .split(',')
    .map((part) => part.split(';')[0]?.trim().toLowerCase())
    .some((type) => type === 'multipart/mixed' || type === 'multipart/*' || type === '*/*');
};

export const parseStructuredStringList = (value: string | null) => {
  if (!value) return [];
  return [...value.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) =>
    (match[1] ?? '').replace(/\\(.)/g, '$1'),
  );
};

const lower = (value: string | null) => (value ? value.toLowerCase() : null);

export const parseManifestRequest = (headers: Headers, url: URL): ParsedRequest => {
  const platform = parsePlatform(headers.get('expo-platform') ?? url.searchParams.get('platform'));
  if (!platform)
    return { kind: 'error', status: 400, message: 'expo-platform must be ios or android' };
  const runtimeVersion =
    headers.get('expo-runtime-version') ?? url.searchParams.get('runtime-version');
  if (!runtimeVersion || !isSafeSegment(runtimeVersion)) {
    return { kind: 'error', status: 400, message: 'expo-runtime-version is missing or invalid' };
  }
  const channel = headers.get('expo-channel-name') ?? url.searchParams.get('channel');
  if (!channel || !isSafeSegment(channel)) {
    return { kind: 'error', status: 400, message: 'expo-channel-name is missing or invalid' };
  }
  const protocol = headers.get('expo-protocol-version');
  if (protocol !== null && protocol !== '1') {
    return { kind: 'error', status: 400, message: 'Only expo-protocol-version 1 is supported' };
  }
  if (!acceptsMultipart(headers.get('accept'))) {
    return { kind: 'error', status: 406, message: 'Only multipart/mixed responses are supported' };
  }
  return {
    kind: 'ok',
    request: {
      platform,
      runtimeVersion,
      channel,
      currentUpdateId: lower(headers.get('expo-current-update-id')),
      embeddedUpdateId: lower(headers.get('expo-embedded-update-id')),
      failedUpdateIds: parseStructuredStringList(headers.get('expo-recent-failed-update-ids')).map(
        (id) => id.toLowerCase(),
      ),
    },
  };
};

export const decideReply = (request: ManifestRequest, record: StoredRecord | null): Reply => {
  if (!record) return { kind: 'none' };
  switch (record.kind) {
    case 'update': {
      const id = record.id.toLowerCase();
      if (id === request.currentUpdateId) return { kind: 'none' };
      if (request.failedUpdateIds.includes(id)) return { kind: 'none' };
      return { kind: 'manifest', record };
    }
    case 'rollback': {
      const onEmbedded =
        request.currentUpdateId !== null && request.currentUpdateId === request.embeddedUpdateId;
      if (onEmbedded) return { kind: 'none' };
      return { kind: 'directive', record };
    }
  }
};

export const signatureHeader = (signature: string) =>
  `sig="${signature}", keyid="${SIGNATURE_KEY_ID}"`;

export const multipartResponse = (
  partName: 'manifest' | 'directive',
  body: string,
  signature: string,
  boundary: string,
) => {
  const crlf = '\r\n';
  return {
    contentType: `multipart/mixed; boundary=${boundary}`,
    body: [
      `--${boundary}`,
      `Content-Disposition: form-data; name="${partName}"`,
      'Content-Type: application/json; charset=utf-8',
      `expo-signature: ${signatureHeader(signature)}`,
      '',
      body,
      `--${boundary}--`,
      '',
    ].join(crlf),
  };
};

const isString = (value: unknown): value is string => typeof value === 'string';

export const parseStoredRecord = (value: unknown): StoredRecord | null => {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  if (!isString(record.createdAt) || !isString(record.body) || !isString(record.signature)) {
    return null;
  }
  const message = isString(record.message) ? record.message : '';
  const gitCommit = isString(record.gitCommit) ? record.gitCommit : null;
  if (record.kind === 'update' && isString(record.id)) {
    return {
      kind: 'update',
      id: record.id,
      createdAt: record.createdAt,
      message,
      gitCommit,
      body: record.body,
      signature: record.signature,
    };
  }
  if (record.kind === 'rollback') {
    return {
      kind: 'rollback',
      createdAt: record.createdAt,
      message,
      gitCommit,
      body: record.body,
      signature: record.signature,
    };
  }
  return null;
};

export const bearerToken = (header: string | null) => {
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? null;
};
