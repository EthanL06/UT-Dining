import { createHash, createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildManifest,
  contentTypeFor,
  fileFacts,
  parseExportMetadata,
  republish,
  rollBackToEmbeddedDirective,
  signBody,
} from './manifest.ts';

const bytes = (text: string) => new TextEncoder().encode(text);

const exportMetadata = {
  version: 0,
  bundler: 'metro',
  fileMetadata: {
    ios: {
      bundle: '_expo/static/js/ios/entry-abc.hbc',
      assets: [
        { path: 'assets/0a328cd9', ext: 'png' },
        { path: 'assets/7d40544b', ext: 'ttf' },
      ],
    },
  },
};

describe('parseExportMetadata', () => {
  it('reads the bundle and assets for the platform', () => {
    expect(parseExportMetadata(exportMetadata, 'ios')).toEqual({
      bundle: '_expo/static/js/ios/entry-abc.hbc',
      assets: [
        { path: 'assets/0a328cd9', ext: 'png' },
        { path: 'assets/7d40544b', ext: 'ttf' },
      ],
    });
  });

  it('fails clearly when the platform was not exported', () => {
    expect(() => parseExportMetadata(exportMetadata, 'android')).toThrow(/no android bundle/);
  });
});

describe('fileFacts', () => {
  it('hashes like expo-updates checks', () => {
    const facts = fileFacts({ path: 'assets/x', ext: 'png' }, bytes('hello'));
    expect(facts.hash).toBe(createHash('sha256').update('hello').digest('base64url'));
    expect(facts.key).toBe('5d41402abc4b2a76b9719d911017c592');
    expect(facts.contentType).toBe('image/png');
    expect(facts.fileExtension).toBe('.png');
    expect(facts.size).toBe(5);
  });

  it('falls back to a generic type for unknown extensions', () => {
    expect(contentTypeFor('xyz')).toBe('application/octet-stream');
    expect(contentTypeFor(null)).toBe('application/octet-stream');
  });
});

describe('buildManifest', () => {
  const launch = fileFacts({ path: 'b', ext: null }, bytes('bundle'), 'application/javascript');
  const font = fileFacts({ path: 'f', ext: 'ttf' }, bytes('font'));
  const manifest = buildManifest({
    id: 'id-1',
    createdAt: new Date('2026-12-09T05:00:00.000Z'),
    runtimeVersion: '2.2.0',
    launch,
    assets: [font],
    expoConfig: { name: 'UT Dining' },
    baseUrl: 'https://updates.utdining.app/',
    bucket: 'prod',
  });

  it('points every file at the bucket on the update server', () => {
    expect(manifest.launchAsset).toEqual({
      hash: launch.hash,
      key: launch.key,
      contentType: 'application/javascript',
      url: `https://updates.utdining.app/assets/prod/${launch.hash}`,
    });
    expect(manifest.assets).toEqual([
      {
        hash: font.hash,
        key: font.key,
        contentType: 'font/ttf',
        fileExtension: '.ttf',
        url: `https://updates.utdining.app/assets/prod/${font.hash}`,
      },
    ]);
  });

  it('carries the app config for Constants.expoConfig', () => {
    expect(manifest).toMatchObject({
      id: 'id-1',
      createdAt: '2026-12-09T05:00:00.000Z',
      runtimeVersion: '2.2.0',
      metadata: {},
      extra: { expoClient: { name: 'UT Dining' } },
    });
  });

  it('republishes with a new id and time and the same files', () => {
    const again = republish(manifest, new Date('2026-12-10T00:00:00.000Z'), 'id-2');
    expect(again).toEqual({ ...manifest, id: 'id-2', createdAt: '2026-12-10T00:00:00.000Z' });
  });
});

describe('signBody', () => {
  it('makes an RSA-SHA256 signature the public key verifies', () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const body = rollBackToEmbeddedDirective(new Date('2026-12-09T05:00:00.000Z'));
    const signature = signBody(
      body,
      privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    );
    expect(createVerify('RSA-SHA256').update(body).verify(publicKey, signature, 'base64')).toBe(
      true,
    );
    expect(JSON.parse(body)).toEqual({
      type: 'rollBackToEmbedded',
      parameters: { commitTime: '2026-12-09T05:00:00.000Z' },
    });
  });
});
