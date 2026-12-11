import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Image } from './png.ts';
import { compareImages, report } from './screenshot-diff.ts';

const image = (width: number, height: number, paint?: (x: number, y: number) => number): Image => {
  const pixels = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = paint?.(x, y) ?? 255;
      pixels.set([value, value, value], (y * width + x) * 3);
    }
  }
  return { width, height, channels: 3, pixels };
};

describe('screenshot diff', () => {
  it('treats identical shots and status bar changes as the same', () => {
    assert.equal(compareImages('home', image(10, 100), image(10, 100)).kind, 'same');
    const clock = image(10, 100, (_x, y) => (y < 5 ? 0 : 255));
    assert.equal(compareImages('home', image(10, 100), clock).kind, 'same');
  });

  it('reports where a block of content moved', () => {
    const before = image(10, 100, (_x, y) => (y >= 40 && y < 50 ? 0 : 255));
    const after = image(10, 100, (_x, y) => (y >= 44 && y < 54 ? 0 : 255));
    const diff = compareImages('home', before, after);
    assert.equal(diff.kind, 'changed');
    if (diff.kind === 'changed') {
      assert.equal(diff.top, 40);
      assert.equal(diff.bottom, 53);
    }
  });

  it('reports a size change', () => {
    assert.equal(compareImages('home', image(10, 100), image(10, 90)).kind, 'resized');
  });

  it('writes a table of only the screens that differ', () => {
    const text = report([
      { kind: 'same', name: 'home-light' },
      { kind: 'new', name: 'events-light' },
    ]);
    assert.match(text, /2 screenshot\(s\), 1 differ/);
    assert.match(text, /\| events-light \| new screen/);
    assert.doesNotMatch(text, /\| home-light/);
  });
});
