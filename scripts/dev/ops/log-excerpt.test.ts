import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { logExcerpt, logTail, pruneRuns, type SavedRun } from './log-excerpt.ts';

const log = (count: number, errorAt: number | null) =>
  Array.from({ length: count }, (_, i) =>
    i === errorAt
      ? `2026-12-09T06:00:00.0000000Z ##[error]Process completed with exit code 1.`
      : `2026-12-09T06:00:00.0000000Z line ${i}`,
  ).join('\n');

describe('logTail', () => {
  it('ends just after the first error', () => {
    const tail = logTail(log(100, 50), 10).split('\n');
    assert.equal(tail.length, 10);
    assert.equal(tail.at(-1), 'line 54');
    assert.ok(tail.includes('##[error]Process completed with exit code 1.'));
  });

  it('drops timestamps and groups', () => {
    assert.equal(
      logTail('2026-12-09T06:00:00Z ##[group]Run x\n2026-12-09T06:00:00Z hello'),
      'hello',
    );
  });
});

describe('logExcerpt', () => {
  it('keeps the lines before the first error and the end of the log', () => {
    const lines = logExcerpt(log(1000, 500), 10, 5).split('\n');
    assert.equal(lines[0], '… 490 lines …');
    assert.ok(lines.includes('line 490'));
    assert.ok(lines.includes('##[error]Process completed with exit code 1.'));
    assert.ok(lines.includes('line 505'));
    assert.ok(lines.some((line) => /^… \d+ lines …$/.test(line) && line !== '… 490 lines …'));
    assert.equal(lines.at(-1), 'line 999');
  });

  it('keeps only the end when nothing says error', () => {
    const lines = logExcerpt(log(100, null), 150, 5).split('\n');
    assert.deepEqual(lines, ['line 95', 'line 96', 'line 97', 'line 98', 'line 99']);
  });

  it('keeps a short log whole', () => {
    assert.equal(logExcerpt(log(3, 1)).split('\n').length, 3);
  });
});

describe('pruneRuns', () => {
  const run = (id: number, createdAt: string): SavedRun => ({
    id,
    workflow: 'CI',
    branch: 'b',
    sha: 'abc',
    prs: [],
    conclusion: 'failure',
    url: '',
    createdAt,
    jobs: [],
  });

  it('drops runs older than the window and keeps the newest first', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    const kept = pruneRuns(
      [
        run(1, '2026-12-01T00:00:00Z'),
        run(2, '2026-12-19T00:00:00Z'),
        run(3, '2026-12-18T00:00:00Z'),
      ],
      now,
    );
    assert.deepEqual(
      kept.map((r) => r.id),
      [2, 3],
    );
  });
});
