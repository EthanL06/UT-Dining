import { describe, expect, it } from 'vitest';
import {
  bucketForChannel,
  decideReply,
  historyKey,
  isAssetHash,
  isSafeSegment,
  type ManifestRequest,
  multipartResponse,
  parseManifestRequest,
  parseStoredRecord,
  parseStructuredStringList,
  type StoredRollback,
  type StoredUpdate,
} from './protocol.ts';

const URL_ROOT = new URL('https://updates.utdining.app/');

const headers = (values: Record<string, string>) => new Headers(values);

const base = {
  'expo-platform': 'ios',
  'expo-runtime-version': '2.2.0',
  'expo-channel-name': 'production',
  'expo-protocol-version': '1',
  accept: 'multipart/mixed,application/expo+json,application/json',
};

const update: StoredUpdate = {
  kind: 'update',
  id: '0754DD6E-3B7C-4F3B-9E4A-2D8B6B1C0F11',
  createdAt: '2026-12-09T05:00:00.000Z',
  message: 'fix: menu',
  gitCommit: 'abc1234',
  body: '{"id":"x"}',
  signature: 'c2ln',
};

const rollback: StoredRollback = {
  kind: 'rollback',
  createdAt: '2026-12-09T06:00:00.000Z',
  message: '',
  gitCommit: null,
  body: '{"type":"rollBackToEmbedded"}',
  signature: 'c2ln',
};

const request = (overrides: Partial<ManifestRequest> = {}): ManifestRequest => ({
  platform: 'ios',
  runtimeVersion: '2.2.0',
  channel: 'production',
  currentUpdateId: null,
  embeddedUpdateId: 'embedded',
  failedUpdateIds: [],
  ...overrides,
});

describe('parseManifestRequest', () => {
  it('reads what expo-updates sends', () => {
    const parsed = parseManifestRequest(
      headers({
        ...base,
        'expo-current-update-id': 'ABC',
        'expo-embedded-update-id': 'DEF',
        'expo-recent-failed-update-ids': '"AAA", "bbb"',
      }),
      URL_ROOT,
    );
    expect(parsed).toEqual({
      kind: 'ok',
      request: {
        platform: 'ios',
        runtimeVersion: '2.2.0',
        channel: 'production',
        currentUpdateId: 'abc',
        embeddedUpdateId: 'def',
        failedUpdateIds: ['aaa', 'bbb'],
      },
    });
  });

  it('takes query parameters when headers are missing', () => {
    const parsed = parseManifestRequest(
      headers({}),
      new URL('https://updates.utdining.app/?platform=ios&runtime-version=abc123&channel=pr-12'),
    );
    expect(parsed.kind).toBe('ok');
  });

  it.each([
    [{ 'expo-platform': 'web' }, 400],
    [{ 'expo-runtime-version': '' }, 400],
    [{ 'expo-runtime-version': '../2.2.0' }, 400],
    [{ 'expo-channel-name': 'a/b' }, 400],
    [{ 'expo-protocol-version': '0' }, 400],
    [{ accept: 'application/json' }, 406],
  ])('rejects %o', (override, status) => {
    const parsed = parseManifestRequest(headers({ ...base, ...override }), URL_ROOT);
    expect(parsed).toMatchObject({ kind: 'error', status });
  });

  it('accepts a wildcard accept header', () => {
    expect(parseManifestRequest(headers({ ...base, accept: '*/*' }), URL_ROOT).kind).toBe('ok');
  });
});

describe('decideReply', () => {
  it('has nothing to send before the first publish', () => {
    expect(decideReply(request(), null)).toEqual({ kind: 'none' });
  });

  it('sends the manifest to a phone on another update', () => {
    expect(decideReply(request({ currentUpdateId: 'other' }), update)).toEqual({
      kind: 'manifest',
      record: update,
    });
  });

  it('sends nothing to a phone already running the update, ignoring case', () => {
    expect(decideReply(request({ currentUpdateId: update.id.toLowerCase() }), update)).toEqual({
      kind: 'none',
    });
  });

  it('does not resend an update that just failed to launch', () => {
    expect(decideReply(request({ failedUpdateIds: [update.id.toLowerCase()] }), update)).toEqual({
      kind: 'none',
    });
  });

  it('sends the rollback directive to phones running a downloaded update', () => {
    expect(decideReply(request({ currentUpdateId: 'downloaded' }), rollback)).toEqual({
      kind: 'directive',
      record: rollback,
    });
  });

  it('skips the rollback for phones already on the built-in code', () => {
    expect(
      decideReply(request({ currentUpdateId: 'embedded', embeddedUpdateId: 'embedded' }), rollback),
    ).toEqual({ kind: 'none' });
  });
});

describe('multipartResponse', () => {
  it('signs the one part with the expected header', () => {
    const response = multipartResponse('manifest', '{"a":1}', 'c2ln', 'b0undary');
    expect(response.contentType).toBe('multipart/mixed; boundary=b0undary');
    expect(response.body).toBe(
      [
        '--b0undary',
        'Content-Disposition: form-data; name="manifest"',
        'Content-Type: application/json; charset=utf-8',
        'expo-signature: sig="c2ln", keyid="main"',
        '',
        '{"a":1}',
        '--b0undary--',
        '',
      ].join('\r\n'),
    );
  });
});

describe('helpers', () => {
  it('maps only the production channel to the prod bucket', () => {
    expect(bucketForChannel('production')).toBe('prod');
    expect(bucketForChannel('staging')).toBe('dev');
    expect(bucketForChannel('pr-12')).toBe('dev');
  });

  it('accepts safe path segments only', () => {
    expect(isSafeSegment('7155cdb68d9f')).toBe(true);
    expect(isSafeSegment('2.2.0')).toBe(true);
    expect(isSafeSegment('..')).toBe(false);
    expect(isSafeSegment('a b')).toBe(false);
  });

  it('accepts base64url SHA-256 hashes only', () => {
    expect(isAssetHash('47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU')).toBe(true);
    expect(isAssetHash('../etc/passwd')).toBe(false);
  });

  it('parses a structured header string list', () => {
    expect(parseStructuredStringList('"a", "b\\"c"')).toEqual(['a', 'b"c']);
    expect(parseStructuredStringList(null)).toEqual([]);
  });

  it('sorts history keys by time', () => {
    const early = historyKey('staging', 'abc', 'ios', update);
    const late = historyKey('staging', 'abc', 'ios', rollback);
    expect(early < late).toBe(true);
    expect(early).toBe(`history/staging/abc/ios/2026-12-09T050000.000Z-${update.id}.json`);
  });

  it('validates stored records', () => {
    expect(parseStoredRecord(update)).toEqual(update);
    expect(parseStoredRecord(rollback)).toEqual(rollback);
    expect(
      parseStoredRecord({ kind: 'update', createdAt: 'x', body: 'y', signature: 'z' }),
    ).toBeNull();
    expect(parseStoredRecord('nope')).toBeNull();
  });
});
