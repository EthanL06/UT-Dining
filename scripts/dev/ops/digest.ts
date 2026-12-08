import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Metric, SourceResult } from './alert-rules.ts';
import {
  type Advisory,
  type AlertIssue,
  compareVersions,
  DIGEST_LABEL,
  type Digest,
  digestTitle,
  type FailedRun,
  parseDigestData,
  renderDigest,
  type Section,
  type SlowQuery,
  type VersionUsers,
  type WorkerErrors,
  weekRange,
} from './digest-rules.ts';
import { ETHAN, env, gh, ghAll, PROD_REF, REPO, tryGh } from './github.ts';
import { asArray, asNumber, asRecord, fetchJson, missing } from './ops-fetch.ts';
import { readCloudflare, readVercel, readWorkerDays } from './usage-hosting.ts';
import { posthogQuery, readEas, readPosthog } from './usage-sources.ts';
import { readSupabase, supabaseHeaders, supabaseSql } from './usage-supabase.ts';

const USAGE = `Usage: make digest [ARGS="--dry-run"]

Weekly health digest (the Ops digest workflow, Monday mornings). Opens one GitHub issue labelled
${DIGEST_LABEL} for last week (Monday to Sunday, UTC) and closes the previous one: users by app version
(PostHog), usage against the free plans with the trend from last week, failed workflow runs and
alert issues, the 5 slowest queries (pg_stat_statements), new Supabase advisor warnings and
Cloudflare Worker errors. --dry-run prints the issue and writes nothing. Uses the same keys as
make alerts.`;

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const dryRun = values['dry-run'];
const now = new Date();
const { start, end } = weekRange(now);
const endExclusive = new Date(Date.parse(`${end}T00:00:00Z`) + 86_400_000).toISOString();
const runUrl =
  env('RUN_URL') ??
  (env('GITHUB_RUN_ID')
    ? `https://github.com/${REPO}/actions/runs/${env('GITHUB_RUN_ID')}`
    : 'a local run');

const toSection = <T>(result: SourceResult<T>): Section<T> => {
  switch (result.status) {
    case 'ready':
      return { status: 'ready', value: result.value };
    case 'not_configured':
      return { status: 'unavailable', reason: `add ${result.missing.join(' and ')}` };
    case 'failed':
      return { status: 'unavailable', reason: result.detail };
  }
};

const readVersions = async (): Promise<SourceResult<VersionUsers[]>> => {
  const absent = missing(['POSTHOG_PERSONAL_API_KEY']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const rows = await posthogQuery(
    `select properties.$app_version as version, count(distinct person_id) from events where timestamp >= toDateTime('${start} 00:00:00') and timestamp < toDateTime('${endExclusive.slice(0, 10)} 00:00:00') and version is not null group by version order by count(distinct person_id) desc limit 20`,
  );
  if (rows.status !== 'ready') return rows;
  return {
    status: 'ready',
    value: rows.value.flatMap((row) => {
      const users = asNumber(row[1]);
      return typeof row[0] === 'string' && users !== null ? [{ version: row[0], users }] : [];
    }),
  };
};

const latestVersion = (versions: Section<VersionUsers[]>) => {
  if (versions.status !== 'ready') return null;
  const total = versions.value.reduce((sum, row) => sum + row.users, 0);
  const common = versions.value.filter((row) => row.users >= Math.max(5, total * 0.02));
  return (
    common
      .map((row) => row.version)
      .sort(compareVersions)
      .at(-1) ?? null
  );
};

const readFailedRuns = (): SourceResult<FailedRun[]> => {
  const result = tryGh<{ workflow_runs: { name: string; html_url: string; created_at: string }[] }>(
    `actions/runs?branch=main&status=failure&per_page=100&created=${start}..${end}`,
  );
  if (!result.ok) return { status: 'failed', detail: result.error.message };
  const byName = new Map<string, FailedRun>();
  for (const run of [...result.data.workflow_runs].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )) {
    const current = byName.get(run.name) ?? { workflow: run.name, count: 0, lastUrl: run.html_url };
    byName.set(run.name, { workflow: run.name, count: current.count + 1, lastUrl: run.html_url });
  }
  return { status: 'ready', value: [...byName.values()].sort((a, b) => b.count - a.count) };
};

const ALERT_LABELS = [
  'ops-alert',
  'scrape-failed',
  'open-data-failed',
  'scraper-health',
  'places-health',
];

const readAlertIssues = (): SourceResult<AlertIssue[]> => {
  const seen = new Map<number, AlertIssue>();
  for (const label of ALERT_LABELS) {
    const result = tryGh<
      {
        number: number;
        title: string;
        state: 'open' | 'closed';
        html_url: string;
        created_at: string;
        pull_request?: unknown;
      }[]
    >(`issues?labels=${label}&state=all&since=${start}T00:00:00Z&per_page=100`);
    if (!result.ok) return { status: 'failed', detail: result.error.message };
    for (const issue of result.data) {
      if (issue.pull_request || issue.created_at >= endExclusive) continue;
      seen.set(issue.number, {
        number: issue.number,
        title: issue.title,
        state: issue.state,
        url: issue.html_url,
      });
    }
  }
  return { status: 'ready', value: [...seen.values()].sort((a, b) => a.number - b.number) };
};

const readSlowQueries = async (): Promise<SourceResult<SlowQuery[]>> => {
  const absent = missing(['SUPABASE_ACCESS_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const rows = await supabaseSql(
    "select query, calls, mean_exec_time, total_exec_time from extensions.pg_stat_statements where calls >= 5 and query not ilike '%pg_stat_statements%' and query not ilike '%pg_catalog%' order by mean_exec_time desc limit 5",
  );
  if (rows.status !== 'ready') return rows;
  return {
    status: 'ready',
    value: rows.value.map((row) => ({
      query: String(row.query ?? ''),
      calls: asNumber(row.calls) ?? 0,
      meanMs: asNumber(row.mean_exec_time) ?? 0,
      totalMs: asNumber(row.total_exec_time) ?? 0,
    })),
  };
};

const readAdvisories = async (): Promise<SourceResult<Advisory[]>> => {
  const absent = missing(['SUPABASE_ACCESS_TOKEN']);
  if (absent.length > 0) return { status: 'not_configured', missing: absent };
  const advisories: Advisory[] = [];
  for (const kind of ['performance', 'security']) {
    const result = await fetchJson(
      `https://api.supabase.com/v1/projects/${PROD_REF}/advisors/${kind}`,
      {
        headers: supabaseHeaders(),
      },
    );
    if (!result.ok) return { status: 'failed', detail: `${kind} advisor ${result.detail}` };
    for (const lint of asArray(asRecord(result.data).lints)) {
      const record = asRecord(lint);
      const level = String(record.level ?? '');
      if (level !== 'WARN' && level !== 'ERROR') continue;
      advisories.push({
        name: String(record.name ?? ''),
        level,
        title: String(record.title ?? record.name ?? ''),
        detail: String(record.detail ?? '')
          .replace(/\s+/g, ' ')
          .slice(0, 200),
      });
    }
  }
  return { status: 'ready', value: advisories };
};

const readWorkers = async (): Promise<SourceResult<WorkerErrors[]>> => {
  const days = await readWorkerDays(now, 8);
  if (days.status !== 'ready') return days;
  const byScript = new Map<string, WorkerErrors>();
  for (const row of days.value) {
    if (row.date < start || row.date > end) continue;
    const current = byScript.get(row.script) ?? { script: row.script, requests: 0, errors: 0 };
    current.requests += row.requests;
    current.errors += row.errors;
    byScript.set(row.script, current);
  }
  return { status: 'ready', value: [...byScript.values()].sort((a, b) => b.requests - a.requests) };
};

const sources = await Promise.all([
  readSupabase(now),
  readPosthog(now),
  readVercel(now),
  readCloudflare(now),
]);
const metrics: Metric[] = [
  ...[...sources, readEas()].flatMap((result) => (result.status === 'ready' ? result.value : [])),
];

const allDigests = ghAll<{
  number: number;
  title: string;
  body: string | null;
  pull_request?: unknown;
}>(`issues?labels=${DIGEST_LABEL}&state=all`, 200).filter((issue) => !issue.pull_request);
const title = digestTitle(start, end);
const previousIssue = allDigests.find(
  (issue) => issue.title !== title && parseDigestData(issue.body ?? ''),
);
const versions = toSection(await readVersions());

const digest: Digest = {
  weekStart: start,
  weekEnd: end,
  versions,
  latestVersion: latestVersion(versions),
  metrics,
  failedRuns: toSection(readFailedRuns()),
  alertIssues: toSection(readAlertIssues()),
  slowQueries: toSection(await readSlowQueries()),
  advisories: toSection(await readAdvisories()),
  workers: toSection(await readWorkers()),
  previous: previousIssue ? parseDigestData(previousIssue.body ?? '') : null,
};

const body = renderDigest(digest, runUrl);
if (env('GITHUB_ACTIONS')) {
  const sections: [string, Section<unknown>][] = [
    ['Users by version', digest.versions],
    ['Failed jobs', digest.failedRuns],
    ['Alert issues', digest.alertIssues],
    ['Slow queries', digest.slowQueries],
    ['Advisors', digest.advisories],
    ['Workers', digest.workers],
  ];
  for (const [name, section] of sections) {
    console.log(
      section.status === 'ready'
        ? `::notice title=${name}::ready`
        : `::warning title=${name}::${section.reason.replace(/[\r\n]+/g, ' ')}`,
    );
  }
  console.log(`::notice title=Usage::${digest.metrics.length} usage numbers`);
}
console.log(`# ${title}\n\n${body}`);
const stepSummary = env('GITHUB_STEP_SUMMARY');
if (stepSummary)
  appendFileSync(stepSummary, `# ${title}${dryRun ? ' (dry run)' : ''}\n\n${body}\n`);

if (!dryRun) {
  const open = ghAll<{ number: number; title: string; pull_request?: unknown }>(
    `issues?labels=${DIGEST_LABEL}&state=open`,
  ).filter((issue) => !issue.pull_request);
  const existing = open.find((issue) => issue.title === title);
  let number: number;
  if (existing) {
    gh(`issues/${existing.number}`, 'PATCH', { body });
    number = existing.number;
  } else {
    tryGh('labels', 'POST', {
      name: DIGEST_LABEL,
      color: '0e8a16',
      description: 'Weekly health digest',
    });
    number = gh<{ number: number }>('issues', 'POST', {
      title,
      body,
      labels: [DIGEST_LABEL],
      assignees: [env('ASSIGNEE') ?? ETHAN],
    }).number;
  }
  for (const old of open.filter((issue) => issue.number !== number)) {
    gh(`issues/${old.number}/comments`, 'POST', { body: `This week's digest is #${number}.` });
    gh(`issues/${old.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
  }
  console.log(`Digest is #${number}`);
}
