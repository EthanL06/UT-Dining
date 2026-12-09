import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { env, getPr, gh, ghText, REPO, readCiLog, say, sleep } from './github.ts';
import { CI_LOGS_BRANCH, logExcerpt, pruneRuns, type SavedRun } from './log-excerpt.ts';

const USAGE = `Usage: make ci-logs [RUN=<id or run URL>] [PR=<n>] [BRANCH=<name>]
       node scripts/dev/ops/ci-logs.ts [--run <id|url>] [--pr <n>] [--branch <name>]
       node scripts/dev/ops/ci-logs.ts save <run id>     (the CI logs workflow)

Cloud sessions can't download Actions logs (the log API redirects to blob storage the proxy
blocks). The "CI logs" workflow saves the part of each failed job's log that matters (150 lines
before the first error, every error, the last 40 lines) to the ${CI_LOGS_BRANCH} branch for 14 days,
and this prints it.
  --run <id|url>   every failed job of that run
  --pr <n>         failed runs of the PR's current head commit
  --branch <name>  the newest failed run on that branch
  (nothing)        the 20 newest saved failures`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    run: { type: 'string' },
    pr: { type: 'string' },
    branch: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const FAILED = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure']);

interface Job {
  id: number;
  name: string;
  conclusion: string | null;
  steps?: { name: string; conclusion: string | null }[];
}

interface Run {
  id: number;
  name: string;
  head_branch: string;
  head_sha: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  run_attempt: number;
  pull_requests: { number: number }[];
}

const savedRuns = (): SavedRun[] => {
  const text = readCiLog('runs.json');
  return text ? (JSON.parse(text) as SavedRun[]) : [];
};

const save = async (runId: number) => {
  const run = gh<Run>(`actions/runs/${runId}`);
  const jobs = gh<{ jobs: Job[] }>(`actions/runs/${runId}/attempts/${run.run_attempt}/jobs`).jobs;
  const failed = jobs.filter((job) => job.conclusion !== null && FAILED.has(job.conclusion));
  if (failed.length === 0) {
    say.ok(`run ${runId} has no failed jobs`);
    return;
  }
  const files = new Map<string, string>();
  const entry: SavedRun = {
    id: run.id,
    workflow: run.name,
    branch: run.head_branch,
    sha: run.head_sha,
    prs: run.pull_requests.map((pr) => pr.number),
    conclusion: run.conclusion ?? 'unknown',
    url: run.html_url,
    createdAt: run.created_at,
    jobs: [],
  };
  for (const job of failed) {
    const failedStep =
      job.steps?.find((step) => step.conclusion === 'failure' || step.conclusion === 'cancelled')
        ?.name ?? null;
    const log = (() => {
      try {
        return logExcerpt(ghText(`actions/jobs/${job.id}/logs`));
      } catch (error) {
        return `(could not read the job log: ${error instanceof Error ? error.message : String(error)})`;
      }
    })();
    const header = [
      `${run.name} / ${job.name}: ${job.conclusion}`,
      `Step: ${failedStep ?? 'unknown'}`,
      `Run: ${run.html_url}/job/${job.id}`,
      `Branch ${run.head_branch} at ${run.head_sha.slice(0, 7)}${entry.prs.length ? `, PR #${entry.prs.join(', #')}` : ''}`,
      '',
    ].join('\n');
    files.set(`jobs/${job.id}.txt`, `${header}${log}\n`);
    entry.jobs.push({ id: job.id, name: job.name, conclusion: job.conclusion ?? '', failedStep });
  }

  const token = env('GH_TOKEN') ?? '';
  const remote = token
    ? `https://x-access-token:${token}@github.com/${REPO}.git`
    : `https://github.com/${REPO}.git`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const work = mkdtempSync(join(tmpdir(), 'ci-logs-'));
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
        cwd: work,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
    try {
      git('init', '-q');
      const fetched = spawnSync('git', ['fetch', '-q', '--depth', '1', remote, CI_LOGS_BRANCH], {
        cwd: work,
      });
      if (fetched.status === 0) git('checkout', '-q', 'FETCH_HEAD');
      else git('checkout', '-q', '--orphan', 'ci-logs');
      const indexPath = join(work, 'runs.json');
      const before = readIndex(indexPath);
      const runs = pruneRuns(
        [entry, ...before.filter((saved) => saved.id !== entry.id)],
        new Date(),
      );
      const keep = new Set(runs.flatMap((saved) => saved.jobs.map((job) => `jobs/${job.id}.txt`)));
      mkdirSync(join(work, 'jobs'), { recursive: true });
      for (const [path, text] of files) writeFileSync(join(work, path), text);
      for (const saved of before.flatMap((old) => old.jobs.map((job) => `jobs/${job.id}.txt`))) {
        if (!keep.has(saved)) rmSync(join(work, saved), { force: true });
      }
      writeFileSync(indexPath, `${JSON.stringify(runs, null, 2)}\n`);
      git('add', '-A');
      if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: work }).status === 0) {
        say.ok(`run ${run.id} is already saved in ${CI_LOGS_BRANCH}`);
        return;
      }
      git(
        '-c',
        'user.name=github-actions[bot]',
        '-c',
        'user.email=41898282+github-actions[bot]@users.noreply.github.com',
        'commit',
        '-q',
        '-m',
        `chore: logs of ${run.name} run ${run.id}`,
      );
      const pushed = spawnSync('git', ['push', '-q', remote, `HEAD:refs/heads/${CI_LOGS_BRANCH}`], {
        cwd: work,
        encoding: 'utf8',
      });
      if (pushed.status === 0) {
        say.ok(`saved ${failed.length} failed job log(s) of run ${run.id} to ${CI_LOGS_BRANCH}`);
        return;
      }
      say.warn(`push rejected (attempt ${attempt}), retrying`);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
    await sleep(attempt * 3000);
  }
  say.die(`could not push to ${CI_LOGS_BRANCH}`);
};

const runIdOf = (value: string): number => {
  const id = Number(/actions\/runs\/(\d+)/.exec(value)?.[1] ?? value);
  if (!Number.isInteger(id) || id <= 0) return say.die(USAGE, 2);
  return id;
};

const printRun = (saved: SavedRun) => {
  say.step(`${saved.workflow} on ${saved.branch} (${saved.conclusion}) ${saved.url}`);
  for (const job of saved.jobs) {
    const text = readCiLog(`jobs/${job.id}.txt`);
    console.log(text ?? `(no saved log for job ${job.name})`);
  }
};

const saveNow = async (id: number): Promise<SavedRun> => {
  const run = gh<Run>(`actions/runs/${id}`);
  if (run.conclusion === null) return say.die(`run ${id} is still going`);
  if (!FAILED.has(run.conclusion))
    return say.die(`run ${id} ended ${run.conclusion}, nothing to save`);
  say.step(`run ${id} has no saved logs yet; asking the CI logs workflow to save them`);
  const dispatched = spawnSync(
    'gh',
    ['workflow', 'run', 'ci-logs.yml', '--repo', REPO, '--ref', 'staging', '-f', `run=${id}`],
    { encoding: 'utf8' },
  );
  if (dispatched.status !== 0)
    return say.die(`could not start ci-logs.yml: ${dispatched.stderr.trim()}`);
  for (let i = 0; i < 24; i++) {
    await sleep(10_000);
    const saved = savedRuns().find((entry) => entry.id === id);
    if (saved) return saved;
  }
  return say.die(`the CI logs workflow didn't save run ${id} within 4 minutes`);
};

const read = async () => {
  const runs = savedRuns();
  if (values.run) {
    const id = runIdOf(values.run);
    let saved = runs.find((run) => run.id === id);
    if (!saved) saved = await saveNow(id);
    printRun(saved);
    return;
  }
  if (values.pr) {
    const sha = getPr(Number(values.pr)).head.sha;
    const matches = runs.filter((run) => run.sha === sha);
    if (matches.length === 0)
      say.die(`no saved failures for PR #${values.pr} at ${sha.slice(0, 7)}`);
    for (const saved of matches) printRun(saved);
    return;
  }
  if (values.branch) {
    const saved = runs.find((run) => run.branch === values.branch);
    if (!saved) say.die(`no saved failures on ${values.branch}`);
    printRun(saved);
    return;
  }
  if (runs.length === 0) say.die(`nothing saved on ${CI_LOGS_BRANCH} yet`);
  for (const saved of runs.slice(0, 20)) {
    console.log(
      `${saved.createdAt.slice(0, 16)} ${String(saved.id).padEnd(12)} ${saved.workflow} on ${saved.branch}: ${saved.jobs.map((job) => `${job.name}${job.failedStep ? ` (${job.failedStep})` : ''}`).join(', ')}`,
    );
  }
  say.note('make ci-logs RUN=<id> prints one');
};

if (import.meta.url === `file://${process.argv[1]}`) {
  if (positionals[0] === 'save') await save(runIdOf(positionals[1] ?? ''));
  else await read();
}

function readIndex(path: string): SavedRun[] {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as SavedRun[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}
