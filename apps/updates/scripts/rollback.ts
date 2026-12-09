import { parseArgs } from 'node:util';
import { createClient } from '../src/client.ts';
import {
  type Manifest,
  republish,
  rollBackToEmbeddedDirective,
  signBody,
} from '../src/manifest.ts';
import { isSafeSegment, type StoredRecord } from '../src/protocol.ts';
import { bucketFor, privateKey, publishToken, updatesUrl } from './env.ts';
import { fail, say } from './log.ts';

const { values } = parseArgs({
  options: {
    channel: { type: 'string' },
    'runtime-version': { type: 'string' },
    to: { type: 'string' },
    production: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

const channel = values.channel ?? fail('--channel is required');
const runtimeVersion = values['runtime-version'] ?? fail('--runtime-version is required');
if (!isSafeSegment(channel) || !isSafeSegment(runtimeVersion))
  fail('channel or runtime version has unsafe characters');

const platform = 'ios';
const bucket = bucketFor(channel, values.production);
const target = { channel, runtimeVersion, platform } as const;
const client = createClient(updatesUrl(bucket), bucket, publishToken(bucket));
const list = await client.records(target);

const describe = (record: StoredRecord | null) =>
  record
    ? `${record.createdAt} ${record.kind === 'update' ? record.id : 'built-in code'} ${record.message}`.trim()
    : 'nothing published';

if (!values.to) {
  say(`Live: ${describe(list.latest)}`);
  for (const record of list.history) say(`  ${describe(record)}`);
  say(
    '\nPass --to <update id> to republish one, or --to embedded to send phones back to the built-in code.',
  );
  process.exit(0);
}

const now = new Date();
const next = (): StoredRecord => {
  if (values.to === 'embedded') {
    const body = rollBackToEmbeddedDirective(now);
    return {
      kind: 'rollback',
      createdAt: now.toISOString(),
      message: 'Back to the built-in code',
      gitCommit: null,
      body,
      signature: signBody(body, privateKey(bucket)),
    };
  }
  const source = list.history.find((record) => record.kind === 'update' && record.id === values.to);
  if (source?.kind !== 'update') {
    return fail(
      `update ${values.to} is not in the last ${list.history.length} publishes of ${channel}/${runtimeVersion}`,
    );
  }
  const manifest = republish(JSON.parse(source.body) as Manifest, now);
  const body = JSON.stringify(manifest);
  return {
    kind: 'update',
    id: manifest.id,
    createdAt: manifest.createdAt,
    message: `Republished ${source.id}${source.message ? `: ${source.message}` : ''}`,
    gitCommit: source.gitCommit,
    body,
    signature: signBody(body, privateKey(bucket)),
  };
};

const record = next();
say(`Live now: ${describe(list.latest)}`);
say(`${values['dry-run'] ? 'Would publish' : 'Publishing'}: ${describe(record)}`);
if (!values['dry-run']) await client.putRecord(target, record);
