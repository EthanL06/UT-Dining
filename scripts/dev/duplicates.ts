import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Clone = {
  lines: number;
  firstFile: { name: string; start: number };
  secondFile: { name: string; start: number };
};

const BASELINE_PATH = 'scripts/dev/duplicates-baseline.json';
const MIN_TOKENS = '40';
const DIRS = ['mobile', 'website', 'dashboard'].flatMap((app) => [
  `apps/${app}/app`,
  `apps/${app}/components`,
]);

const out = mkdtempSync(join(tmpdir(), 'jscpd-'));
execFileSync(
  'pnpm',
  [
    'exec',
    'jscpd',
    '--silent',
    '--min-tokens',
    MIN_TOKENS,
    '--format',
    'tsx',
    '--ignore',
    '**/*.test.tsx',
    '--reporters',
    'json',
    '--output',
    out,
    ...DIRS,
  ],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
const clones = (
  JSON.parse(readFileSync(join(out, 'jscpd-report.json'), 'utf8')) as { duplicates: Clone[] }
).duplicates;
rmSync(out, { recursive: true, force: true });

const counts: Record<string, number> = {};
for (const clone of clones) {
  for (const file of new Set([clone.firstFile.name, clone.secondFile.name])) {
    counts[file] = (counts[file] ?? 0) + 1;
  }
}

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
  process.stdout.write(`wrote ${BASELINE_PATH} (${clones.length} known copies)\n`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Record<string, number>;
let failed = false;
for (const [file, count] of Object.entries(counts)) {
  if (count <= (baseline[file] ?? 0)) continue;
  failed = true;
  process.stdout.write(`${file}: ${count} copied blocks (baseline ${baseline[file] ?? 0})\n`);
  for (const clone of clones) {
    if (clone.firstFile.name !== file && clone.secondFile.name !== file) continue;
    process.stdout.write(
      `  ${clone.firstFile.name}:${clone.firstFile.start} = ${clone.secondFile.name}:${clone.secondFile.start} (${clone.lines} lines)\n`,
    );
  }
}
const shrinkable = Object.entries(baseline).filter(([file, count]) => (counts[file] ?? 0) < count);
if (shrinkable.length > 0 && !failed) {
  process.stdout.write(
    `${shrinkable.length} baseline entries can shrink: run make check-dupes ARGS=--update and commit ${BASELINE_PATH}\n`,
  );
}
process.exit(failed ? 1 : 0);
