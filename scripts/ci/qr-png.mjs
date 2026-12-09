import { createRequire } from 'node:module';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const makeCrcTable = () => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
};

const CRC_TABLE = makeCrcTable();

const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) {
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type, data) => {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, crcInput, crcBuf]);
};

export const matrixToPng = (matrix, { targetWidth = 360, margin = 4 } = {}) => {
  const side = Math.round(Math.sqrt(matrix.length));
  if (side * side !== matrix.length || side <= 0) {
    throw new Error(`invalid QR matrix length: ${matrix.length}`);
  }
  const totalModules = side + margin * 2;
  const scale = Math.max(1, Math.floor(targetWidth / totalModules));
  const width = totalModules * scale;
  const height = width;
  const stride = 1 + width;
  const raw = Buffer.alloc(stride * height, 255);

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0;
    const modY = Math.floor(y / scale) - margin;
    if (modY < 0 || modY >= side) continue;
    const modRow = modY * side;
    for (let x = 0; x < width; x += 1) {
      const modX = Math.floor(x / scale) - margin;
      if (modX < 0 || modX >= side) continue;
      if (matrix[modRow + modX]) {
        raw[rowOffset + 1 + x] = 0;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 0;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
};

export const loadToQr = (mobileDir) => {
  const mobileReq = createRequire(path.join(mobileDir, 'package.json'));
  const expoReq = createRequire(mobileReq.resolve('expo/package.json'));
  const cliReq = createRequire(expoReq.resolve('@expo/cli/package.json'));
  const { toQR } = cliReq('toqr');
  return toQR;
};

export const generateQrPng = (text, { mobileDir, targetWidth = 360, margin = 4 }) => {
  const toQR = loadToQr(mobileDir);
  const matrix = toQR(text);
  return matrixToPng(matrix, { targetWidth, margin });
};
