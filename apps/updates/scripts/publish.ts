import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createClient } from '../src/client.ts';
import {
  buildManifest,
  type FileFacts,
  fileFacts,
  parseExportMetadata,
  signBody,
} from '../src/manifest.ts';
import { isSafeSegment, type StoredUpdate } from '../src/protocol.ts';
import { bucketFor, privateKey, publishToken, updatesUrl } from './env.ts';
import { fail, say } from './log.ts';

const DEV_REFRESH_DAYS = 20;
const UPLOAD_CONCURRENCY = 4;

const { values } = parseArgs({
  options: {
    channel: { type: 'string' },
    'runtime-version': { type: 'string' },
    dist: { type: 'string' },
    config: { type: 'string' },
    message: { type: 'string', default: '' },
    'git-commit': { type: 'string' },
    production: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

const channel = values.channel ?? fail('--channel is required');
const runtimeVersion = values['runtime-version'] ?? fail('--runtime-version is required');
const dist = values.dist ?? fail('--dist is required');
const configPath = values.config ?? fail('--config is required');
if (!isSafeSegment(channel) || !isSafeSegment(runtimeVersion))
  fail('channel or runtime version has unsafe characters');

const platform = 'ios';
const bucket = bucketFor(channel, values.production);
const baseUrl = updatesUrl(bucket);
const expoConfig = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
const exported = parseExportMetadata(
  JSON.parse(readFileSync(join(dist, 'metadata.json'), 'utf8')),
  platform,
);

const read = (path: string) => new Uint8Array(readFileSync(join(dist, path)));
const launch = fileFacts(
  { path: exported.bundle, ext: null },
  read(exported.bundle),
  'application/javascript',
);
const assets = exported.assets.map((asset) => fileFacts(asset, read(asset.path)));

const manifest = buildManifest({
  createdAt: new Date(),
  runtimeVersion,
  launch,
  assets,
  expoConfig,
  baseUrl,
  bucket,
});
const body = JSON.stringify(manifest);
const files = [launch, ...assets];
const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

const summary = {
  id: manifest.id,
  createdAt: manifest.createdAt,
  channel,
  runtimeVersion,
  platform,
  bucket,
  files: files.length,
  megabytes: Number((totalBytes / 1_048_576).toFixed(2)),
};

if (values['dry-run']) {
  say(JSON.stringify({ ...summary, dryRun: true }, null, 2));
  process.exit(0);
}

const record: StoredUpdate = {
  kind: 'update',
  id: manifest.id,
  createdAt: manifest.createdAt,
  message: values.message,
  gitCommit: values['git-commit'] ?? null,
  body,
  signature: signBody(body, privateKey(bucket)),
};

const client = createClient(baseUrl, bucket, publishToken(bucket));
const unique = [...new Map(files.map((file) => [file.hash, file])).values()];
const missing = new Set(
  await client.missing(
    unique.map((file) => file.hash),
    bucket === 'dev' ? DEV_REFRESH_DAYS : null,
  ),
);
const uploads: FileFacts[] = unique.filter((file) => missing.has(file.hash));

const queue = [...uploads];
await Promise.all(
  Array.from({ length: UPLOAD_CONCURRENCY }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      await client.putAsset(file.hash, read(file.path), file.contentType);
    }
  }),
);

await client.putRecord({ channel, runtimeVersion, platform }, record);
say(JSON.stringify({ ...summary, uploaded: uploads.length }, null, 2));
