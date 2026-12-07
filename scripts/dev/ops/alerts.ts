import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  ALERT_LABEL,
  type Check,
  type IssueAction,
  issueKey,
  type Metric,
  type OpenIssue,
  planIssue,
  readerCheck,
  type SourceResult,
  usageCheck,
  usedText,
} from './alert-rules.ts';
import {
  edgeCheck,
  pushCheck,
  readAlertRuns,
  readCronDetail,
  readFunctionStats,
  readScraperRuns,
  scrapeChecks,
} from './failure-checks.ts';
import { ETHAN, env, gh, ghAll, REPO, tryGh } from './github.ts';
import { isoDay } from './ops-fetch.ts';
import { readCloudflare, readVercel } from './usage-hosting.ts';
import { readEas, readPosthog } from './usage-sources.ts';
import { egressCheck, readEgress, readSupabase } from './usage-supabase.ts';

const USAGE = `Usage: make alerts [ARGS="--dry-run | --out <dir>"]

Daily ops alerts (the ops-alerts workflow). Reads prod usage against the free plan limits (Supabase,
PostHog, EAS, Vercel, Cloudflare) and checks for failures the workflows can't report themselves (a
scrape that never started, the Supabase scrape timer, edge function errors, favorite alert pushes).
Each problem gets one GitHub issue labelled ${ALERT_LABEL}: it opens past 70% or on a day over 3x the
week's average, gets a comment at 90% or on a new failure, and closes once things are back.
--dry-run prints what it would do and writes nothing. --out <dir> also writes alerts.json there.
Env: GH_TOKEN, SUPABASE_ACCESS_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_KEY, POSTHOG_PERSONAL_API_KEY,
EXPO_TOKEN, VERCEL_TOKEN, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID (each source is skipped
when its keys are missing).`;

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    out: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const dryRun = values['dry-run'];
const now = new Date();
const today = isoDay(now);
const runUrl =
  env('RUN_URL') ??
  (env('GITHUB_RUN_ID')
    ? `https://github.com/${REPO}/actions/runs/${env('GITHUB_RUN_ID')}`
    : 'a local run');

interface SourceReport {
  source: string;
  status: SourceResult<unknown>['status'];
  detail?: string;
}

const sources: SourceReport[] = [];
const failures: { source: string; detail: string }[] = [];

const take = <T>(source: string, result: SourceResult<T>): T | null => {
  switch (result.status) {
    case 'ready':
      sources.push({ source, status: 'ready' });
      return result.value;
    case 'not_configured':
      sources.push({
        source,
        status: 'not_configured',
        detail: `needs ${result.missing.join(', ')}`,
      });
      return null;
    case 'failed':
      sources.push({ source, status: 'failed', detail: result.detail });
      failures.push({ source, detail: result.detail });
      return null;
  }
};

const [supabase, egress, posthog, vercel, cloudflare, functionStats, alertRuns, cronDetail] =
  await Promise.all([
    readSupabase(now),
    readEgress(now),
    readPosthog(now),
    readVercel(now),
    readCloudflare(now),
    readFunctionStats(now),
    readAlertRuns(now),
    readCronDetail(),
  ]);
const eas = readEas();
const scraperRuns = readScraperRuns();

const metrics: Metric[] = [
  ...(take('Supabase usage', supabase) ?? []),
  ...(take('PostHog usage', posthog) ?? []),
  ...(take('EAS usage', eas) ?? []),
  ...(take('Vercel deployments', vercel) ?? []),
  ...(take('Cloudflare Workers', cloudflare) ?? []),
];

const openIssues = dryRun && !env('GH_TOKEN') ? [] : loadOpenIssues();

function loadOpenIssues(): (OpenIssue & { key: string })[] {
  const issues = ghAll<{ number: number; body: string | null; pull_request?: unknown }>(
    `issues?labels=${ALERT_LABEL}&state=open`,
  );
  return issues.flatMap((issue) => {
    const body = issue.body ?? '';
    const key = issueKey(body);
    if (!key || issue.pull_request) return [];
    const comments = ghAll<{ body: string }>(`issues/${issue.number}/comments`).map(
      (comment) => comment.body,
    );
    return [{ key, number: issue.number, body, comments }];
  });
}

const openFor = (key: string) => openIssues.find((issue) => issue.key === key) ?? null;

const checks: Check[] = metrics.map((metric) =>
  usageCheck(metric, today, openFor(metric.key) !== null),
);

const egressDay = take('Supabase egress logs', egress);
if (egressDay) {
  if (env('GITHUB_ACTIONS')) {
    console.log(
      `::notice title=Supabase egress::${egressDay.requests} requests, ${egressDay.unknown} without a size, ${Math.round(egressDay.bytes / 1024 ** 2)} MB sized`,
    );
  }
  checks.push(egressCheck(egressDay, today, openFor('supabase-egress-rate') !== null));
}
const runs = take('GitHub scraper runs', scraperRuns);
if (runs) checks.push(...scrapeChecks(runs, now, cronDetail));
const stats = take('Supabase edge logs', functionStats);
if (stats) checks.push(edgeCheck(stats, today));
const pushes = take('Favorite alert runs', alertRuns);
if (pushes) checks.push(pushCheck(pushes));
checks.push(readerCheck(failures, today));

const planned = checks.map((check) => ({
  check,
  actions: planIssue(check, openFor(check.key), runUrl),
}));

const ensureLabel = () => {
  tryGh('labels', 'POST', {
    name: ALERT_LABEL,
    color: 'd93f0b',
    description: 'A free plan limit is close or a scheduled job failed',
  });
};

const apply = (action: IssueAction) => {
  switch (action.kind) {
    case 'none':
      return 'nothing';
    case 'open': {
      ensureLabel();
      const issue = gh<{ number: number }>('issues', 'POST', {
        title: action.title,
        body: action.body,
        labels: [ALERT_LABEL],
        assignees: [env('ASSIGNEE') ?? ETHAN],
      });
      return `opened #${issue.number}`;
    }
    case 'comment':
      gh(`issues/${action.number}/comments`, 'POST', { body: action.body });
      return `commented on #${action.number}`;
    case 'close':
      gh(`issues/${action.number}/comments`, 'POST', { body: action.body });
      gh(`issues/${action.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
      return `closed #${action.number}`;
  }
};

const results = planned.map(({ check, actions }) => ({
  key: check.key,
  state: check.state,
  title: check.state === 'firing' ? check.title : check.summary,
  done: actions.map((action) => (dryRun ? `would ${action.kind}` : apply(action))),
}));

const metricRows = metrics.map(
  (metric) => `| ${metric.service} ${metric.name} | ${usedText(metric)} |`,
);
const summary = [
  `## Ops alerts${dryRun ? ' (dry run)' : ''}`,
  '',
  '| Usage | Used |',
  '| --- | --- |',
  ...metricRows,
  '',
  '| Check | State | Action |',
  '| --- | --- | --- |',
  ...results.map(
    (result) =>
      `| ${result.key} | ${result.state}: ${result.title} | ${result.done.join(', ') || 'none'} |`,
  ),
  '',
  '| Source | Read |',
  '| --- | --- |',
  ...sources.map(
    (source) =>
      `| ${source.source} | ${source.status}${source.detail ? `: ${source.detail}` : ''} |`,
  ),
].join('\n');

console.log(summary);
if (env('GITHUB_ACTIONS')) {
  const oneLine = (text: string) => text.replace(/[\r\n]+/g, ' ').replace(/%/g, '%25');
  console.log(
    `::notice title=Usage::${oneLine(metrics.map((metric) => `${metric.service} ${metric.name} ${usedText(metric)}`).join('; ') || 'no usage read')}`,
  );
  const acted = results.filter((result) => result.done.length > 0);
  console.log(
    `::notice title=Issues${dryRun ? ' (dry run)' : ''}::${oneLine(acted.map((result) => `${result.key} (${result.title}): ${result.done.join(', ')}`).join('; ') || 'nothing to change')}`,
  );
  for (const source of sources.filter((item) => item.status !== 'ready')) {
    const level = source.status === 'failed' ? 'warning' : 'notice';
    console.log(`::${level} title=${source.source}::${oneLine(source.detail ?? source.status)}`);
  }
}
const stepSummary = env('GITHUB_STEP_SUMMARY');
if (stepSummary) appendFileSync(stepSummary, `${summary}\n`);
if (values.out) {
  mkdirSync(values.out, { recursive: true });
  writeFileSync(
    join(values.out, 'alerts.json'),
    `${JSON.stringify({ generatedAt: now.toISOString(), metrics, sources, results }, null, 2)}\n`,
  );
}
