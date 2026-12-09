import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { generateQrPng, matrixToPng } from './qr-png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MOBILE_DIR = path.join(ROOT, 'apps/mobile');

test('generateQrPng produces a valid decodable grayscale PNG around 360x360', () => {
  const png = generateQrPng('ut-dining-dev://preview/490', { mobileDir: MOBILE_DIR });
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let idat = Buffer.alloc(0);
  const chunkTypes = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const data = png.subarray(offset + 8, offset + 8 + length);
    chunkTypes.push(type);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      assert.equal(data[8], 8);
      assert.equal(data[9], 0);
    } else if (type === 'IDAT') {
      idat = Buffer.concat([idat, data]);
    }
    offset += 12 + length;
  }

  assert.deepEqual(chunkTypes, ['IHDR', 'IDAT', 'IEND']);
  assert.equal(width, height);
  assert.ok(width >= 300 && width <= 360, `unexpected width ${width}`);

  const raw = inflateSync(idat);
  assert.equal(raw.length, height * (1 + width));
  assert.equal(raw[0], 0);
  assert.equal(raw[1], 255);
  assert.ok(raw.includes(0) && raw.includes(255));
});

test('matrixToPng rejects non-square matrices', () => {
  assert.throws(() => matrixToPng(new Uint8Array(10)), /invalid QR matrix length/);
});
