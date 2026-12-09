import { readFileSync } from 'node:fs';
import { UPDATES_URLS } from '../src/client.ts';
import { type Bucket, bucketForChannel } from '../src/protocol.ts';
import { fail } from './log.ts';

const required = (name: string) => process.env[name] || fail(`${name} is not set`);

export const updatesUrl = (bucket: Bucket) => process.env.OTA_URL || UPDATES_URLS[bucket];

export const publishToken = (bucket: Bucket) =>
  required(bucket === 'prod' ? 'OTA_PUBLISH_TOKEN_PROD' : 'OTA_PUBLISH_TOKEN_DEV');

export const privateKey = (bucket: Bucket) => {
  const name = bucket === 'prod' ? 'OTA_PRIVATE_KEY_PROD' : 'OTA_PRIVATE_KEY_DEV';
  const value = process.env[name];
  if (value) return value;
  const path = process.env[`${name}_PATH`];
  if (path) return readFileSync(path, 'utf8');
  return fail(`${name} (or ${name}_PATH) is not set`);
};

export const bucketFor = (channel: string, allowProduction: boolean) => {
  const bucket = bucketForChannel(channel);
  if (bucket === 'prod' && !allowProduction) {
    fail('publishing to production needs --production');
  }
  return bucket;
};
