import { createHash, createVerify, X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Manifest } from '../src/manifest.ts';
import { bucketForChannel } from '../src/protocol.ts';
import { updatesUrl } from './env.ts';
import { fail, say } from './log.ts';

const { values } = parseArgs({
  options: {
    channel: { type: 'string' },
    'runtime-version': { type: 'string' },
    certificate: { type: 'string' },
    'skip-assets': { type: 'boolean', default: false },
  },
});

const channel = values.channel ?? fail('--channel is required');
const runtimeVersion = values['runtime-version'] ?? fail('--runtime-version is required');

const response = await fetch(updatesUrl(bucketForChannel(channel)), {
  headers: {
    accept: 'multipart/mixed,application/expo+json,application/json',
    'expo-platform': 'ios',
    'expo-protocol-version': '1',
    'expo-runtime-version': runtimeVersion,
    'expo-channel-name': channel,
    'expo-expect-signature': 'sig, keyid="main", alg="rsa-v1_5-sha256"',
  },
});

if (response.status === 204) {
  say(`Nothing published for ${channel} on runtime ${runtimeVersion}.`);
  process.exit(0);
}
if (!response.ok) fail(`manifest request failed: ${response.status} ${await response.text()}`);

const boundary = response.headers.get('content-type')?.match(/boundary=([^;]+)/)?.[1];
if (!boundary) fail(`expected a multipart response, got ${response.headers.get('content-type')}`);
const text = await response.text();
const part = text.split(`--${boundary}`).find((chunk) => chunk.includes('name="'));
if (!part) fail('the response has no parts');
const [head = '', ...rest] = (part as string).replace(/^\r\n/, '').split('\r\n\r\n');
const body = rest.join('\r\n\r\n').replace(/\r\n$/, '');
const name = head.match(/name="([^"]+)"/)?.[1];
const signature = head.match(/expo-signature: sig="([^"]+)"/i)?.[1];
if (!signature) fail(`the ${name} part is not signed`);

if (values.certificate) {
  const publicKey = new X509Certificate(readFileSync(values.certificate)).publicKey;
  const valid = createVerify('RSA-SHA256')
    .update(body, 'utf8')
    .verify(publicKey, signature as string, 'base64');
  if (!valid) fail('the signature does not match the certificate');
  say('Signature matches the certificate.');
}

if (name === 'directive') {
  say(`Directive: ${body}`);
  process.exit(0);
}

const manifest = JSON.parse(body) as Manifest;
say(`Update ${manifest.id} from ${manifest.createdAt}, ${manifest.assets.length + 1} files.`);
if (manifest.runtimeVersion !== runtimeVersion)
  fail(`manifest runtime is ${manifest.runtimeVersion}`);
if (values['skip-assets']) process.exit(0);

let bytes = 0;
for (const asset of [manifest.launchAsset, ...manifest.assets]) {
  const file = await fetch(asset.url, { headers: { accept: asset.contentType } });
  if (!file.ok) fail(`${asset.url} answered ${file.status}`);
  const data = new Uint8Array(await file.arrayBuffer());
  bytes += data.byteLength;
  const hash = createHash('sha256').update(data).digest('base64url');
  if (hash !== asset.hash) fail(`${asset.url} does not match its hash`);
}
say(`All files download and match their hashes (${(bytes / 1_048_576).toFixed(1)} MB).`);
