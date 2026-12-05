import { createReadStream, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';

interface Point {
  type: string;
  metric: string;
  data: { time: string; value: number; tags?: Record<string, string> };
}

interface Window {
  opens: number;
  requests: number;
  failed: number;
  bytes: number;
  durations: number[];
}

const WINDOW_MS = 30_000;
const SLOW_MS = 2000;
const FAILING = 0.01;

const file = process.argv[2];
if (!file) throw new Error('Usage: node scripts/load/report.ts <k6 results.json.gz>');

const traffic = JSON.parse(readFileSync(join(import.meta.dirname, 'traffic.json'), 'utf8')) as {
  appOpensPerMinute: number;
};

const percentile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
};

const windows = new Map<number, Window>();
const endpoints = new Map<string, { durations: number[]; failed: number; count: number }>();
const voteResults = new Map<string, number>();
let start = Number.POSITIVE_INFINITY;
let totalBytes = 0;

const windowAt = (time: number) => {
  const key = Math.floor(time / WINDOW_MS) * WINDOW_MS;
  let found = windows.get(key);
  if (!found) {
    found = { opens: 0, requests: 0, failed: 0, bytes: 0, durations: [] };
    windows.set(key, found);
  }
  return found;
};

const stream = createReadStream(file);
const lines = createInterface({
  input: file.endsWith('.gz') ? stream.pipe(createGunzip()) : stream,
});

for await (const line of lines) {
  if (!line.startsWith('{"type":"Point"') && !line.startsWith('{"metric"')) continue;
  const point = JSON.parse(line) as Point;
  if (point.type !== 'Point') continue;
  const time = Date.parse(point.data.time);
  const tags = point.data.tags ?? {};
  if (tags.name?.startsWith('setup') || tags.scenario === undefined) continue;
  start = Math.min(start, time);
  const window = windowAt(time);
  const name = tags.name ?? 'other';
  switch (point.metric) {
    case 'app_opens':
      window.opens += point.data.value;
      break;
    case 'data_received':
      window.bytes += point.data.value;
      totalBytes += point.data.value;
      break;
    case 'votes':
      voteResults.set(tags.result ?? '?', (voteResults.get(tags.result ?? '?') ?? 0) + 1);
      break;
    case 'http_req_duration': {
      window.requests += 1;
      window.durations.push(point.data.value);
      const endpoint = endpoints.get(name) ?? { durations: [], failed: 0, count: 0 };
      endpoint.durations.push(point.data.value);
      endpoint.count += 1;
      endpoints.set(name, endpoint);
      break;
    }
    case 'http_req_failed':
      if (point.data.value === 1) {
        window.failed += 1;
        const endpoint = endpoints.get(name) ?? { durations: [], failed: 0, count: 0 };
        endpoint.failed += 1;
        endpoints.set(name, endpoint);
      }
      break;
    default:
      break;
  }
}

const rows = [...windows.entries()].sort(([a], [b]) => a - b);
const out: string[] = ['## Load test results', ''];
const baseline = traffic.appOpensPerMinute;
let broke: string | null = null;

out.push('| Time | App opens/min | x today | Requests/s | p95 ms | Failed | MB |');
out.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const [key, window] of rows) {
  const elapsed = Math.round((key - Math.floor(start / WINDOW_MS) * WINDOW_MS) / 1000);
  const opensPerMinute = (window.opens * 60_000) / WINDOW_MS;
  const failedShare = window.requests === 0 ? 0 : window.failed / window.requests;
  const p95 = Math.round(percentile(window.durations, 95));
  const scale = (opensPerMinute / baseline).toFixed(1);
  if (!broke && window.requests > 0 && (failedShare > FAILING || p95 > SLOW_MS)) {
    broke = `${scale}x today's peak (${Math.round(opensPerMinute)} app opens a minute) at ${Math.floor(elapsed / 60)}m${elapsed % 60}s: p95 ${p95} ms, ${(failedShare * 100).toFixed(1)}% failed`;
  }
  out.push(
    `| ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')} | ${Math.round(opensPerMinute)} | ${scale} | ${(window.requests / (WINDOW_MS / 1000)).toFixed(1)} | ${p95} | ${(failedShare * 100).toFixed(1)}% | ${(window.bytes / 1e6).toFixed(1)} |`,
  );
}

out.push('', '### By request', '');
out.push('| Request | Count | p50 ms | p95 ms | p99 ms | Failed |');
out.push('| --- | --- | --- | --- | --- | --- |');
for (const [name, endpoint] of [...endpoints.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  out.push(
    `| ${name} | ${endpoint.count} | ${Math.round(percentile(endpoint.durations, 50))} | ${Math.round(percentile(endpoint.durations, 95))} | ${Math.round(percentile(endpoint.durations, 99))} | ${endpoint.failed} |`,
  );
}

if (voteResults.size > 0) {
  out.push(
    '',
    `Votes: ${[...voteResults.entries()].map(([result, count]) => `${result} ${count}`).join(', ')}`,
  );
}
out.push(
  '',
  `Downloaded ${(totalBytes / 1e6).toFixed(0)} MB from Supabase (counts toward its egress quota).`,
);
out.push(
  '',
  broke
    ? `**First trouble:** ${broke}.`
    : `**No trouble:** every 30 s window stayed under ${SLOW_MS} ms p95 and ${FAILING * 100}% failures.`,
);

console.log(out.join('\n'));
