import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng, type Image } from './png.ts';

const STATUS_BAR_SHARE = 0.08;
const TOLERANCE = 32;
const CHANGED_SHARE = 0.002;

export type ScreenDiff =
  | { kind: 'same'; name: string }
  | { kind: 'changed'; name: string; share: number; top: number; bottom: number }
  | { kind: 'resized'; name: string; before: string; after: string }
  | { kind: 'new'; name: string }
  | { kind: 'unreadable'; name: string; reason: string };

const channel = (image: Image, x: number, y: number, c: number) =>
  image.pixels[(y * image.width + x) * image.channels + Math.min(c, image.channels - 1)] ?? 0;

export const compareImages = (name: string, before: Image, after: Image): ScreenDiff => {
  if (before.width !== after.width || before.height !== after.height) {
    return {
      kind: 'resized',
      name,
      before: `${before.width}x${before.height}`,
      after: `${after.width}x${after.height}`,
    };
  }
  const start = Math.floor(after.height * STATUS_BAR_SHARE);
  let changed = 0;
  let top = -1;
  let bottom = -1;
  for (let y = start; y < after.height; y++) {
    let rowChanged = false;
    for (let x = 0; x < after.width; x++) {
      let delta = 0;
      for (let c = 0; c < 3; c++) {
        delta = Math.max(delta, Math.abs(channel(before, x, y, c) - channel(after, x, y, c)));
      }
      if (delta > TOLERANCE) {
        changed++;
        rowChanged = true;
      }
    }
    if (rowChanged) {
      if (top === -1) top = y;
      bottom = y;
    }
  }
  const share = changed / (after.width * (after.height - start));
  if (share < CHANGED_SHARE) return { kind: 'same', name };
  return {
    kind: 'changed',
    name,
    share,
    top: Math.round((top / after.height) * 100),
    bottom: Math.round((bottom / after.height) * 100),
  };
};

const load = (path: string): Image | string => decodePng(readFileSync(path));

export const compareDirs = (baseline: string, current: string): ScreenDiff[] =>
  readdirSync(current)
    .filter((file) => file.endsWith('.png'))
    .sort()
    .map((file) => {
      const name = file.replace(/\.png$/, '');
      const old = join(baseline, file);
      if (!existsSync(old)) return { kind: 'new', name };
      const before = load(old);
      const after = load(join(current, file));
      if (typeof before === 'string') return { kind: 'unreadable', name, reason: before };
      if (typeof after === 'string') return { kind: 'unreadable', name, reason: after };
      return compareImages(name, before, after);
    });

export const report = (diffs: ScreenDiff[]): string => {
  const changed = diffs.filter((diff) => diff.kind !== 'same');
  const lines = [
    '## Screenshot changes against staging',
    '',
    `${diffs.length} screenshot(s), ${changed.length} differ from staging. Check that each change is one this PR meant to make, and that nothing moved that the user didn't move.`,
  ];
  if (changed.length === 0) return lines.join('\n');
  lines.push('', '| Screen | Change |', '| --- | --- |');
  for (const diff of changed) {
    const cell =
      diff.kind === 'changed'
        ? `${(diff.share * 100).toFixed(1)}% of pixels, rows ${diff.top}% to ${diff.bottom}% of the screen`
        : diff.kind === 'resized'
          ? `size ${diff.before} to ${diff.after}`
          : diff.kind === 'new'
            ? 'new screen, no staging shot'
            : `could not read: ${diff.reason}`;
    lines.push(`| ${diff.name} | ${cell} |`);
  }
  return lines.join('\n');
};

if (import.meta.main) {
  const [baseline, current] = process.argv.slice(2);
  if (!baseline || !current) {
    console.error('Usage: node scripts/qa/screenshot-diff.ts <staging dir> <PR dir>');
    process.exit(2);
  }
  const diffs = compareDirs(baseline, current);
  const text = report(diffs);
  console.log(text);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, `${text}\n`);
  for (const diff of diffs) {
    if (diff.kind === 'changed' || diff.kind === 'resized') {
      console.log(`::notice title=Screenshot changed::${diff.name} differs from staging`);
    }
  }
}
