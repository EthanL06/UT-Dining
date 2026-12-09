import { createHash, createSign, randomUUID } from 'node:crypto';
import type { Bucket, Platform } from './protocol.ts';

export type ExportedFile = { path: string; ext: string | null };

export type ExportMetadata = {
  bundle: string;
  assets: ExportedFile[];
};

export type FileFacts = {
  path: string;
  hash: string;
  key: string;
  contentType: string;
  fileExtension: string | null;
  size: number;
};

export type ManifestAsset = {
  hash: string;
  key: string;
  contentType: string;
  fileExtension?: string;
  url: string;
};

export type Manifest = {
  id: string;
  createdAt: string;
  runtimeVersion: string;
  launchAsset: ManifestAsset;
  assets: ManifestAsset[];
  metadata: Record<string, string>;
  extra: Record<string, unknown>;
};

const CONTENT_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  json: 'application/json',
};

export const contentTypeFor = (ext: string | null) =>
  (ext && CONTENT_TYPES[ext.toLowerCase()]) || 'application/octet-stream';

export const parseExportMetadata = (raw: unknown, platform: Platform): ExportMetadata => {
  const files = (raw as { fileMetadata?: Record<string, unknown> } | null)?.fileMetadata?.[
    platform
  ];
  const bundle = (files as { bundle?: unknown } | undefined)?.bundle;
  const assets = (files as { assets?: unknown } | undefined)?.assets;
  if (typeof bundle !== 'string' || !Array.isArray(assets)) {
    throw new Error(
      `metadata.json has no ${platform} bundle; run expo export --platform ${platform}`,
    );
  }
  return {
    bundle,
    assets: assets.map((asset) => {
      const { path, ext } = asset as { path?: unknown; ext?: unknown };
      if (typeof path !== 'string') throw new Error('metadata.json has an asset without a path');
      return { path, ext: typeof ext === 'string' ? ext : null };
    }),
  };
};

export const fileFacts = (
  file: ExportedFile,
  bytes: Uint8Array,
  contentType = contentTypeFor(file.ext),
): FileFacts => ({
  path: file.path,
  hash: createHash('sha256').update(bytes).digest('base64url'),
  key: createHash('md5').update(bytes).digest('hex'),
  contentType,
  fileExtension: file.ext ? `.${file.ext}` : null,
  size: bytes.byteLength,
});

export const assetUrl = (baseUrl: string, bucket: Bucket, hash: string) =>
  `${baseUrl.replace(/\/+$/, '')}/assets/${bucket}/${hash}`;

const toManifestAsset = (
  facts: FileFacts,
  baseUrl: string,
  bucket: Bucket,
  launch: boolean,
): ManifestAsset => ({
  hash: facts.hash,
  key: facts.key,
  contentType: facts.contentType,
  ...(launch || !facts.fileExtension ? {} : { fileExtension: facts.fileExtension }),
  url: assetUrl(baseUrl, bucket, facts.hash),
});

export const buildManifest = (input: {
  id?: string;
  createdAt: Date;
  runtimeVersion: string;
  launch: FileFacts;
  assets: FileFacts[];
  expoConfig: Record<string, unknown>;
  baseUrl: string;
  bucket: Bucket;
}): Manifest => ({
  id: input.id ?? randomUUID(),
  createdAt: input.createdAt.toISOString(),
  runtimeVersion: input.runtimeVersion,
  launchAsset: toManifestAsset(input.launch, input.baseUrl, input.bucket, true),
  assets: input.assets.map((asset) => toManifestAsset(asset, input.baseUrl, input.bucket, false)),
  metadata: {},
  extra: { expoClient: input.expoConfig },
});

export const republish = (
  manifest: Manifest,
  createdAt: Date,
  id: string = randomUUID(),
): Manifest => ({
  ...manifest,
  id,
  createdAt: createdAt.toISOString(),
});

export const rollBackToEmbeddedDirective = (commitTime: Date) =>
  JSON.stringify({
    type: 'rollBackToEmbedded',
    parameters: { commitTime: commitTime.toISOString() },
  });

export const signBody = (body: string, privateKeyPem: string) =>
  createSign('RSA-SHA256').update(body, 'utf8').sign(privateKeyPem, 'base64');
