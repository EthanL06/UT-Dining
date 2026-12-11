import { describe, expect, it } from 'vitest';

import { isNewerRelease, isNewerVersion, whatsNewVersion } from './version';

describe('isNewerVersion', () => {
  it.each([
    ['1.2.4', '2.0.0', true],
    ['1.2.4', '1.3.0', true],
    ['1.2.4', '1.2.5', true],
    ['1.2', '1.2.1', true],
    ['2.0.0', '2.0.0', false],
    ['2.0.0', '2.0', false],
    ['2.0.0', '1.9.9', false],
    ['1.10.0', '1.9.0', false],
  ])('%s -> %s is %s', (current, candidate, expected) => {
    expect(isNewerVersion(current, candidate)).toBe(expected);
  });
});

describe('whatsNewVersion', () => {
  const entries = ['2.2.0', '2.1.0', '2.0.0'];

  it('shows the entry for the version itself', () => {
    expect(whatsNewVersion('2.2.0', '2.1.0', entries)).toBe('2.2.0');
  });

  it('shows the minor release to someone coming from an older release', () => {
    expect(whatsNewVersion('2.2.1', '2.1.0', entries)).toBe('2.2.0');
    expect(whatsNewVersion('2.2.1', null, entries)).toBe('2.2.0');
  });

  it('skips a patch for someone who already saw the minor release', () => {
    expect(whatsNewVersion('2.2.1', '2.2.0', entries)).toBeNull();
    expect(whatsNewVersion('2.2.2', '2.2.1', entries)).toBeNull();
  });

  it('prefers a patch entry of its own', () => {
    expect(whatsNewVersion('2.2.1', '2.2.0', ['2.2.1', ...entries])).toBe('2.2.1');
  });

  it('shows nothing when the release has no entry', () => {
    expect(whatsNewVersion('2.3.0', '2.2.0', entries)).toBeNull();
    expect(whatsNewVersion('2.3.1', '2.2.0', entries)).toBeNull();
  });
});

describe('isNewerRelease', () => {
  it('ignores patch-only updates', () => {
    expect(isNewerRelease('2.2.0', '2.2.1')).toBe(false);
    expect(isNewerRelease('2.2.1', '2.2.9')).toBe(false);
  });

  it('offers minor and major updates', () => {
    expect(isNewerRelease('2.2.1', '2.3.0')).toBe(true);
    expect(isNewerRelease('2.2.0', '3.0.0')).toBe(true);
    expect(isNewerRelease('2.9.4', '2.10.0')).toBe(true);
  });

  it('never offers an older or equal release', () => {
    expect(isNewerRelease('2.3.0', '2.2.1')).toBe(false);
    expect(isNewerRelease('2.2.0', '2.2.0')).toBe(false);
  });
});
