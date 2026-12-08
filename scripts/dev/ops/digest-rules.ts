import { formatAmount, type Metric } from './alert-rules.ts';

export const DIGEST_LABEL = 'ops-digest';
const DATA_PREFIX = `<!-- ${DIGEST_LABEL}-data:`;

export interface VersionUsers {
  version: string;
  users: number;
}

export interface SlowQuery {
  query: string;
  calls: number;
  meanMs: number;
  totalMs: number;
}

export interface Advisory {
  name: string;
  level: string;
  title: string;
  detail: string;
}

export interface FailedRun {
  workflow: string;
  count: number;
  lastUrl: string;
}

export interface WorkerErrors {
  script: string;
  requests: number;
  errors: number;
}

export interface AlertIssue {
  number: number;
  title: string;
  state: 'open' | 'closed';
  url: string;
}

export type Section<T> = { status: 'ready'; value: T } | { status: 'unavailable'; reason: string };

export interface DigestData {
  week: string;
  metrics: Record<string, number>;
  advisories: string[];
}

export interface Digest {
  weekStart: string;
  weekEnd: string;
  versions: Section<VersionUsers[]>;
  latestVersion: string | null;
  metrics: Metric[];
  failedRuns: Section<FailedRun[]>;
  alertIssues: Section<AlertIssue[]>;
  slowQueries: Section<SlowQuery[]>;
  advisories: Section<Advisory[]>;
  workers: Section<WorkerErrors[]>;
  previous: DigestData | null;
}

export const weekRange = (now: Date) => {
  const day = now.getUTCDay();
  const sinceMonday = (day + 6) % 7;
  const thisMonday = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - sinceMonday,
  );
  const start = new Date(thisMonday - 7 * 86_400_000);
  const end = new Date(thisMonday - 86_400_000);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const shortDate = (date: string) => {
  const [, month, day] = date.split('-').map(Number);
  return month && day ? `${MONTHS[month - 1]} ${day}` : date;
};

export const digestTitle = (weekStart: string, weekEnd: string) =>
  `Weekly health: ${shortDate(weekStart)} to ${shortDate(weekEnd)}`;

export const compareVersions = (a: string, b: string) => {
  const parts = (value: string) => value.split(/[.-]/).map((part) => Number(part) || 0);
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

export const parseDigestData = (body: string): DigestData | null => {
  const start = body.indexOf(DATA_PREFIX);
  if (start < 0) return null;
  const end = body.indexOf(' -->', start);
  if (end < 0) return null;
  try {
    return JSON.parse(body.slice(start + DATA_PREFIX.length, end)) as DigestData;
  } catch {
    return null;
  }
};

const advisoryId = (advisory: Advisory) => `${advisory.name}:${advisory.detail}`.slice(0, 200);

export const digestData = (digest: Digest): DigestData => ({
  week: digest.weekStart,
  metrics: Object.fromEntries(digest.metrics.map((metric) => [metric.key, metric.used])),
  advisories:
    digest.advisories.status === 'ready'
      ? digest.advisories.value.map(advisoryId)
      : (digest.previous?.advisories ?? []),
});

export const trend = (now: number, before: number | undefined) => {
  if (before === undefined || before === 0) return 'new this week';
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return 'same as last week';
  return `${change > 0 ? 'up' : 'down'} ${Math.abs(change)}% from last week`;
};

const unavailable = (reason: string) => `_Not available: ${reason}._`;

const versionSection = (digest: Digest) => {
  if (digest.versions.status !== 'ready') return [unavailable(digest.versions.reason)];
  const rows = [...digest.versions.value].sort((a, b) => compareVersions(b.version, a.version));
  const total = rows.reduce((sum, row) => sum + row.users, 0);
  if (total === 0) return ['No app users were recorded this week.'];
  const latest = digest.latestVersion ?? rows[0]?.version ?? '';
  const old = rows
    .filter((row) => compareVersions(row.version, latest) < 0)
    .reduce((sum, row) => sum + row.users, 0);
  return [
    `${total.toLocaleString('en-US')} people opened the app. ${old.toLocaleString('en-US')} (${Math.round((old / total) * 100)}%) are still on a version older than ${latest}.`,
    '',
    '| Version | People | Share |',
    '| --- | ---: | ---: |',
    ...rows.map(
      (row) =>
        `| ${row.version} | ${row.users.toLocaleString('en-US')} | ${Math.round((row.users / total) * 100)}% |`,
    ),
  ];
};

const usageSection = (digest: Digest) => {
  if (digest.metrics.length === 0) return [unavailable('no usage source answered')];
  return [
    '| Usage | Now | Trend |',
    '| --- | --- | --- |',
    ...digest.metrics.map((metric) => {
      const amount = Number.isFinite(metric.limit)
        ? `${formatAmount(metric.used, metric.unit)} of ${formatAmount(metric.limit, metric.unit)} (${Math.round((metric.used / metric.limit) * 100)}%)`
        : formatAmount(metric.used, metric.unit);
      return `| ${metric.service} ${metric.name} | ${amount} | ${trend(metric.used, digest.previous?.metrics[metric.key])} |`;
    }),
  ];
};

const failureSection = (digest: Digest) => {
  const lines: string[] = [];
  if (digest.failedRuns.status === 'ready') {
    if (digest.failedRuns.value.length === 0) lines.push('No workflow on `main` failed this week.');
    for (const run of digest.failedRuns.value) {
      lines.push(
        `- ${run.workflow}: ${run.count} failed ${run.count === 1 ? 'run' : 'runs'} ([latest](${run.lastUrl}))`,
      );
    }
  } else {
    lines.push(unavailable(digest.failedRuns.reason));
  }
  if (digest.alertIssues.status === 'ready' && digest.alertIssues.value.length > 0) {
    lines.push('', 'Alerts this week:', '');
    for (const issue of digest.alertIssues.value) {
      lines.push(
        `- #${issue.number} ${issue.title} (${issue.state === 'open' ? 'still open' : 'closed'})`,
      );
    }
  }
  return lines;
};

const queryText = (query: string) => query.replace(/\s+/g, ' ').replace(/`/g, "'").slice(0, 90);

const slowSection = (digest: Digest) => {
  if (digest.slowQueries.status !== 'ready') return [unavailable(digest.slowQueries.reason)];
  if (digest.slowQueries.value.length === 0) return ['No query stats yet.'];
  return [
    '| Query | Calls | Mean | Total |',
    '| --- | ---: | ---: | ---: |',
    ...digest.slowQueries.value.map(
      (query) =>
        `| \`${queryText(query.query)}\` | ${query.calls.toLocaleString('en-US')} | ${Math.round(query.meanMs)} ms | ${Math.round(query.totalMs / 1000)} s |`,
    ),
  ];
};

const advisorSection = (digest: Digest) => {
  if (digest.advisories.status !== 'ready') return [unavailable(digest.advisories.reason)];
  const before = new Set(digest.previous?.advisories ?? []);
  const fresh = digest.previous
    ? digest.advisories.value.filter((advisory) => !before.has(advisoryId(advisory)))
    : [];
  const counts = `${digest.advisories.value.length} advisor ${digest.advisories.value.length === 1 ? 'warning' : 'warnings'} in total.`;
  if (fresh.length === 0) return [`No new Supabase advisor warnings. ${counts}`];
  return [
    `${fresh.length} new Supabase advisor ${fresh.length === 1 ? 'warning' : 'warnings'}. ${counts}`,
    '',
    ...fresh.map((advisory) => `- ${advisory.level}: ${advisory.title}. ${advisory.detail}`),
  ];
};

const workerSection = (digest: Digest) => {
  if (digest.workers.status !== 'ready') return [unavailable(digest.workers.reason)];
  if (digest.workers.value.length === 0) return ['No Worker requests recorded.'];
  return [
    '| Worker | Requests | Errors |',
    '| --- | ---: | ---: |',
    ...digest.workers.value.map(
      (worker) =>
        `| ${worker.script} | ${worker.requests.toLocaleString('en-US')} | ${worker.errors.toLocaleString('en-US')}${worker.requests > 0 && worker.errors > 0 ? ` (${((worker.errors / worker.requests) * 100).toFixed(1)}%)` : ''} |`,
    ),
  ];
};

export const renderDigest = (digest: Digest, runUrl: string) =>
  [
    `How UT Dining did from ${shortDate(digest.weekStart)} to ${shortDate(digest.weekEnd)}.`,
    '',
    '## Users by app version',
    '',
    ...versionSection(digest),
    '',
    '## Usage',
    '',
    ...usageSection(digest),
    '',
    '## Failed jobs',
    '',
    ...failureSection(digest),
    '',
    '## Slowest database queries',
    '',
    ...slowSection(digest),
    '',
    '## Supabase advisors',
    '',
    ...advisorSection(digest),
    '',
    '## Website and share link Workers',
    '',
    ...workerSection(digest),
    '',
    `- Run: ${runUrl}`,
    '',
    `${DATA_PREFIX}${JSON.stringify(digestData(digest))} -->`,
  ].join('\n');
