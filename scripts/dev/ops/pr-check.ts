import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { addedLines, checkPullRequest, type PullRequest } from '../../ci/pr-body.ts';
import { getPr, OWNER, prAdded, prFiles, say, tryGh } from './github.ts';

const USAGE = `Usage: make pr-check PR=<n>
       make pr-check BODY=<file> [LABELS="screenshots"]
       node scripts/dev/ops/pr-check.ts (--pr <n> | --body <file> | --branch) [--label <name> ...]

Runs the "PR body" CI check before GitHub does:
  --pr <n>       the PR's current body, labels and changed files
  --body <file>  a body you are about to send, against the files this branch changes from origin/staging
  --branch       the open PR for the current branch, if there is one (the pre-push hook uses it)
Exit code: 0 passes, 1 the CI check would fail, 2 usage.`;

const { values } = parseArgs({
  options: {
    pr: { type: 'string' },
    body: { type: 'string' },
    branch: { type: 'boolean', default: false },
    label: { type: 'string', multiple: true, default: [] },
    base: { type: 'string', default: 'origin/staging' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const localFiles = (base: string): string[] => {
  const mergeBase = git('merge-base', base, 'HEAD');
  return [
    ...new Set([
      ...git('diff', '--name-only', mergeBase, 'HEAD').split('\n'),
      ...git('diff', '--name-only', 'HEAD').split('\n'),
    ]),
  ].filter(Boolean);
};

const localAdded = (base: string): string[] => {
  const mergeBase = git('merge-base', base, 'HEAD');
  return [
    ...addedLines(git('diff', '-U0', mergeBase, 'HEAD')),
    ...addedLines(git('diff', '-U0', 'HEAD')),
  ];
};

const fromPr = (number: number): { pr: PullRequest; url: string } => {
  const pr = getPr(number);
  return {
    url: pr.html_url,
    pr: {
      body: pr.body ?? '',
      author: pr.user.login,
      authorType: pr.user.type ?? 'User',
      base: pr.base.ref,
      labels: pr.labels.map((label) => label.name),
      files: prFiles(number),
      title: pr.title,
      added: prAdded(number),
    },
  };
};

const branchPr = (): number | null => {
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const found = tryGh<{ number: number }[]>(
    `pulls?state=open&head=${encodeURIComponent(`${OWNER}:${branch}`)}`,
  );
  return found.ok ? (found.data[0]?.number ?? null) : null;
};

const target = (): { pr: PullRequest; url: string } | null => {
  if (values.pr) return fromPr(Number(values.pr));
  if (values.body) {
    if (!existsSync(values.body)) say.die(`no body file at ${values.body}`, 2);
    return {
      url: values.body,
      pr: {
        body: readFileSync(values.body, 'utf8'),
        author: 'agent',
        authorType: 'User',
        base: 'staging',
        labels: values.label.flatMap((label) => label.split(/[\s,]+/)).filter(Boolean),
        files: localFiles(values.base),
        added: localAdded(values.base),
      },
    };
  }
  if (values.branch) {
    const number = branchPr();
    return number === null ? null : fromPr(number);
  }
  return say.die(USAGE, 2);
};

const found = target();
if (found === null) process.exit(0);
const problems = checkPullRequest(found.pr);
if (problems.length === 0) {
  say.ok(`PR body passes the CI check (${found.url})`);
  process.exit(0);
}
for (const problem of problems) say.bad(problem);
say.note(`Fix the body (${found.url}) before CI runs the "PR body" check.`);
process.exit(1);
