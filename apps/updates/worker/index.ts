import {
  assetKey,
  type Bucket,
  bearerToken,
  bucketForChannel,
  channelKey,
  channelSummary,
  decideReply,
  historyKey,
  historyPrefix,
  isAssetHash,
  isSafeSegment,
  latestKey,
  multipartResponse,
  type Platform,
  parseManifestRequest,
  parseStoredRecord,
  type StoredRecord,
} from '../src/protocol.ts';

type Env = {
  UPDATES_PROD?: R2Bucket;
  UPDATES_DEV?: R2Bucket;
  PUBLISH_TOKEN_PROD?: string;
  PUBLISH_TOKEN_DEV?: string;
};

const PROTOCOL_HEADERS = {
  'expo-protocol-version': '1',
  'expo-sfv-version': '0',
  'cache-control': 'private, max-age=0',
};

const MAX_HASHES_PER_CHECK = 40;
const HISTORY_LIMIT = 20;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

const text = (body: string, status: number) =>
  new Response(body, {
    status,
    headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' },
  });

const bucketFor = (env: Env, bucket: Bucket) =>
  (bucket === 'prod' ? env.UPDATES_PROD : env.UPDATES_DEV) ?? null;

const parseBucket = (value: string | undefined): Bucket | null =>
  value === 'prod' || value === 'dev' ? value : null;

const parsePlatform = (value: string | null): Platform | null =>
  value === 'ios' || value === 'android' ? value : null;

const readRecord = async (bucket: R2Bucket, key: string): Promise<StoredRecord | null> => {
  const object = await bucket.get(key);
  if (!object) return null;
  return parseStoredRecord(await object.json().catch(() => null));
};

const serveManifest = async (request: Request, env: Env, url: URL) => {
  const parsed = parseManifestRequest(request.headers, url);
  if (parsed.kind === 'error') return text(parsed.message, parsed.status);
  const { channel, runtimeVersion, platform } = parsed.request;
  const r2 = bucketFor(env, bucketForChannel(channel));
  if (!r2) return text(`This server has no ${channel} channel`, 404);
  const record = await readRecord(r2, latestKey(channel, runtimeVersion, platform));
  const reply = decideReply(parsed.request, record);
  switch (reply.kind) {
    case 'none':
      return new Response(null, { status: 204, headers: PROTOCOL_HEADERS });
    case 'manifest':
    case 'directive': {
      const part = multipartResponse(
        reply.kind,
        reply.record.body,
        reply.record.signature,
        crypto.randomUUID(),
      );
      return new Response(part.body, {
        status: 200,
        headers: { ...PROTOCOL_HEADERS, 'content-type': part.contentType },
      });
    }
  }
};

const serveAsset = async (env: Env, bucket: Bucket, hash: string) => {
  const object = await bucketFor(env, bucket)?.get(assetKey(hash));
  if (!object) return text('Not found', 404);
  return new Response(object.body, {
    headers: {
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      etag: object.httpEtag,
    },
  });
};

const serveChannel = async (env: Env, channel: string) => {
  const r2 = bucketFor(env, bucketForChannel(channel));
  const object = r2 ? await r2.get(channelKey(channel)) : null;
  if (!object) return text('Nothing published on this channel', 404);
  return new Response(object.body, {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' },
  });
};

const sameSecret = async (given: string, expected: string) => {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(given)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
};

const authorized = async (request: Request, env: Env, bucket: Bucket) => {
  const expected = bucket === 'prod' ? env.PUBLISH_TOKEN_PROD : env.PUBLISH_TOKEN_DEV;
  const given = bearerToken(request.headers.get('authorization'));
  if (!expected || !given) return false;
  return sameSecret(given, expected);
};

const findMissing = async (request: Request, r2: R2Bucket) => {
  const body = (await request.json().catch(() => null)) as {
    hashes?: unknown;
    refreshDays?: unknown;
  } | null;
  const hashes = Array.isArray(body?.hashes) ? body.hashes : null;
  if (
    !hashes ||
    hashes.length > MAX_HASHES_PER_CHECK ||
    !hashes.every((hash) => isAssetHash(hash))
  ) {
    return text(`Send up to ${MAX_HASHES_PER_CHECK} asset hashes`, 400);
  }
  const refreshDays = typeof body?.refreshDays === 'number' ? body.refreshDays : null;
  const staleBefore = refreshDays === null ? null : Date.now() - refreshDays * 86_400_000;
  const heads = await Promise.all(hashes.map((hash) => r2.head(assetKey(hash))));
  const missing = hashes.filter((_, index) => {
    const head = heads[index];
    if (!head) return true;
    return staleBefore !== null && head.uploaded.getTime() < staleBefore;
  });
  return json({ missing });
};

const putAsset = async (request: Request, r2: R2Bucket, hash: string) => {
  if (!request.body) return text('Missing body', 400);
  await r2.put(assetKey(hash), request.body, {
    httpMetadata: {
      contentType: request.headers.get('content-type') ?? 'application/octet-stream',
    },
  });
  return json({ stored: hash });
};

const target = (url: URL, bucket: Bucket) => {
  const channel = url.searchParams.get('channel') ?? '';
  const runtimeVersion = url.searchParams.get('runtime-version') ?? '';
  const platform = parsePlatform(url.searchParams.get('platform'));
  if (!isSafeSegment(channel) || !isSafeSegment(runtimeVersion) || !platform) return null;
  if (bucketForChannel(channel) !== bucket) return null;
  return { channel, runtimeVersion, platform };
};

const putRecord = async (request: Request, r2: R2Bucket, url: URL, bucket: Bucket) => {
  const where = target(url, bucket);
  if (!where) return text('channel, runtime-version and platform are missing or not allowed', 400);
  const record = parseStoredRecord(await request.json().catch(() => null));
  if (!record) return text('Invalid record', 400);
  const serialized = JSON.stringify(record);
  const options = { httpMetadata: { contentType: 'application/json' } };
  await r2.put(
    historyKey(where.channel, where.runtimeVersion, where.platform, record),
    serialized,
    options,
  );
  await r2.put(latestKey(where.channel, where.runtimeVersion, where.platform), serialized, options);
  const summary = channelSummary(where.channel, where.runtimeVersion, where.platform, record);
  await r2.put(channelKey(where.channel), JSON.stringify(summary), options);
  return json({ stored: record.kind === 'update' ? record.id : 'rollback', ...where });
};

const listRecords = async (r2: R2Bucket, url: URL, bucket: Bucket) => {
  const where = target(url, bucket);
  if (!where) return text('channel, runtime-version and platform are missing or not allowed', 400);
  const listing = await r2.list({
    prefix: historyPrefix(where.channel, where.runtimeVersion, where.platform),
  });
  const keys = listing.objects
    .map((object) => object.key)
    .sort()
    .reverse()
    .slice(0, HISTORY_LIMIT);
  const [latest, ...history] = await Promise.all([
    readRecord(r2, latestKey(where.channel, where.runtimeVersion, where.platform)),
    ...keys.map((key) => readRecord(r2, key)),
  ]);
  return json({ ...where, latest, history: history.filter((record) => record !== null) });
};

const admin = async (request: Request, env: Env, url: URL, segments: string[]) => {
  const bucket = parseBucket(segments[1]);
  const r2 = bucket ? bucketFor(env, bucket) : null;
  if (!bucket || !r2) return text('Not found', 404);
  if (!(await authorized(request, env, bucket))) return text('Unauthorized', 401);
  const [, , action, hash] = segments;
  if (request.method === 'POST' && action === 'missing') return findMissing(request, r2);
  if (request.method === 'PUT' && action === 'assets' && hash && isAssetHash(hash)) {
    return putAsset(request, r2, hash);
  }
  if (request.method === 'PUT' && action === 'records') return putRecord(request, r2, url, bucket);
  if (request.method === 'GET' && action === 'records') return listRecords(r2, url, bucket);
  return text('Not found', 404);
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments[0] === 'admin') return admin(request, env, url, segments);
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return text('Method not allowed', 405);
    if (segments.length === 0 || (segments.length === 1 && segments[0] === 'manifest')) {
      return serveManifest(request, env, url);
    }
    if (segments.length === 1 && segments[0] === 'health') return text('ok', 200);
    if (segments[0] === 'channels' && segments.length === 2 && isSafeSegment(segments[1] ?? '')) {
      return serveChannel(env, segments[1] ?? '');
    }
    if (segments[0] === 'assets' && segments.length === 3) {
      const bucket = parseBucket(segments[1]);
      const hash = segments[2] ?? '';
      if (bucket && isAssetHash(hash)) return serveAsset(env, bucket, hash);
    }
    return text('Not found', 404);
  },
} satisfies ExportedHandler<Env>;
