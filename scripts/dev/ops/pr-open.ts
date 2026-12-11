import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { addedLines, checkPullRequest } from '../../ci/pr-body.ts';
import { env, gh, OWNER, say, tryGh } from './github.ts';

const USAGE = `Usage: make pr-open TITLE="feat(mobile): ..." BODY=<file> [THREAD=<project thread URL>] [LABELS="mobile"] [IMAGES=<dir>]
       node scripts/dev/ops/pr-open.ts --title <title> --body <file> [--base staging] [--draft]
                                       [--thread <url>] [--label <name> ...] [--images <dir>]

The one way to open a PR. Write the body to a file first, then run this alone (no other commands
chained to it). It:
  1. Checks the title is a conventional commit, the body has no AI credit, and the body passes the
     "PR body" CI check against this branch's changes (make pr-check).
  2. Checks the current branch is pushed and the remote has this commit.
  3. Opens the PR into staging with one REST call (or says which PR is already open).
  4. Runs make pr-setup on it: attribution lines (THREAD or CLAUDE_PROJECT_THREAD_URL), assignee,
     review request, labels, inline images.`;

const { values } = parseArgs({
  options: {
    title: { type: 'string' },
    body: { type: 'string' },
    base: { type: 'string', default: 'staging' },
    draft: { type: 'boolean', default: false },
    thread: { type: 'string', default: env('CLAUDE_PROJECT_THREAD_URL') },
    label: { type: 'string', multiple: true, default: [] },
    images: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const CONVENTIONAL =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([\w./-]+\))?!?: \S/;
const AI_CREDIT = /generated with \[?claude|co-authored-by:\s*claude|🤖|claude\.com\/claude-code/i;

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const title = values.title ?? say.die(USAGE, 2);
const bodyFile = values.body ?? say.die(USAGE, 2);
if (!existsSync(bodyFile)) say.die(`no body file at ${bodyFile}`, 2);
const body = readFileSync(bodyFile, 'utf8');

if (!CONVENTIONAL.test(title))
  say.die(`"${title}" is not a conventional title, such as "fix(mobile): keep the map pin".`);
if (AI_CREDIT.test(body))
  say.die(
    'the body credits an AI (a "Generated with Claude" line or similar). Remove it: no AI attribution anywhere.',
  );

const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
if (branch === 'HEAD' || /^(main|staging)$/.test(branch))
  say.die(`open PRs from a feature branch, not ${branch}`);
const labels = values.label.flatMap((label) => label.split(/[\s,]+/)).filter(Boolean);
const mergeBase = git('merge-base', `origin/${values.base}`, 'HEAD');
const files = git('diff', '--name-only', mergeBase, 'HEAD').split('\n').filter(Boolean);
const added = addedLines(git('diff', '-U0', mergeBase, 'HEAD'));
const problems = checkPullRequest({
  body,
  author: 'agent',
  authorType: 'User',
  base: values.base,
  labels,
  files,
  title,
  added,
});
if (problems.length > 0) {
  for (const problem of problems) say.bad(problem);
  say.die('fix the body file, then run this again');
}
say.ok('title, body and PR body check');

const head = git('rev-parse', 'HEAD');
const remote = spawnSync('git', ['ls-remote', 'origin', `refs/heads/${branch}`], {
  encoding: 'utf8',
}).stdout.split(/\s/)[0];
if (remote !== head)
  say.die(
    `origin/${branch} is not at ${head.slice(0, 7)}. Push first: git push -u origin ${branch}`,
  );
say.ok(`origin/${branch} is at ${head.slice(0, 7)}`);

const open = tryGh<{ number: number; html_url: string }[]>(
  `pulls?state=open&head=${encodeURIComponent(`${OWNER}:${branch}`)}`,
);
let number = open.ok ? open.data[0]?.number : undefined;
if (number !== undefined) {
  say.warn(`PR #${number} is already open for ${branch}; not opening another`);
} else {
  const created = gh<{ number: number; html_url: string }>('pulls', 'POST', {
    title,
    head: branch,
    base: values.base,
    body,
    draft: values.draft,
  });
  number = created.number;
  say.ok(`opened #${number} ${created.html_url}`);
}

const setup = spawnSync(
  process.execPath,
  [
    'scripts/dev/ops/pr-setup.ts',
    String(number),
    ...(values.thread ? ['--thread', values.thread] : []),
    ...labels.flatMap((label) => ['--label', label]),
    ...(values.images ? ['--images', values.images] : []),
  ],
  { stdio: 'inherit' },
);
process.exit(setup.status ?? 1);
