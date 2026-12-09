import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { YEAR_FONTS } from './yearFonts';

const require = createRequire(import.meta.url);

const postScriptName = (file: string) => {
  const font = readFileSync(file);
  const tables = font.readUInt16BE(4);
  const entry = Array.from({ length: tables }, (_, index) => 12 + index * 16).find(
    (offset) => font.toString('latin1', offset, offset + 4) === 'name',
  );
  if (entry === undefined) return null;
  const table = font.readUInt32BE(entry + 8);
  const count = font.readUInt16BE(table + 2);
  const strings = table + font.readUInt16BE(table + 4);
  for (let index = 0; index < count; index++) {
    const record = table + 6 + index * 12;
    if (font.readUInt16BE(record) === 3 && font.readUInt16BE(record + 6) === 6) {
      const start = strings + font.readUInt16BE(record + 10);
      return Buffer.from(font.subarray(start, start + font.readUInt16BE(record + 8)))
        .swap16()
        .toString('utf16le');
    }
  }
  return null;
};

describe('Year in Food fonts', () => {
  it.each(Object.values(YEAR_FONTS))('%s has its own PostScript name', (name) => {
    expect(postScriptName(require.resolve(`@ut-dining/fonts/${name}.ttf`))).toBe(name);
  });
});
