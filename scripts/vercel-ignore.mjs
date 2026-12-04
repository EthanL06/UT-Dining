import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { appScope } from './ci/deps-scope.mjs';

const BUILD = 1;
const SKIP = 0;

const ALWAYS_PREVIEW_BRANCHES = ['staging'];
const FALLBACK_BASE_BRANCH = 'staging';
const FORK_SEARCH_DEPTH = 200;

const git = (root, args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();

const hasCommit = (root, sha) => {
  try {
    git(root, ['cat-file', '-e', `${sha}^{commit}`]);
    return true;
  } catch {
    return false;
  }
};

const remoteFor = (env) =>
  env.VERCEL_GIT_PROVIDER === 'github' && env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG
    ? `https://github.com/${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}.git`
    : 'origin';

const fetchRef = (root, remote, ref, depth = 1) => {
  try {
    git(root, ['fetch', '--quiet', '--no-tags', `--depth=${depth}`, remote, ref]);
    return git(root, ['rev-parse', 'FETCH_HEAD']);
  } catch {
    return null;
  }
};

const mergeBase = (root, sha) => {
  try {
    return git(root, ['merge-base', 'HEAD', sha]);
  } catch {
    return null;
  }
};

const forkPoint = (root, remote, branch) => {
  const tip = fetchRef(root, remote, FALLBACK_BASE_BRANCH, FORK_SEARCH_DEPTH);
  if (!tip) return null;
  const found = mergeBase(root, tip);
  if (found || !branch) return found;
  try {
    git(root, ['fetch', '--quiet', '--no-tags', `--deepen=${FORK_SEARCH_DEPTH}`, remote, branch]);
  } catch {
    return null;
  }
  return mergeBase(root, tip);
};

const resolveBase = (root, env, log) => {
  const remote = remoteFor(env);
  const previous = env.VERCEL_GIT_PREVIOUS_SHA;
  if (previous) {
    if (hasCommit(root, previous) || fetchRef(root, remote, previous)) {
      log(`Comparing against the last deployed commit ${previous.slice(0, 7)}`);
      return previous;
    }
    log(`Last deployed commit ${previous.slice(0, 7)} is no longer reachable`);
  }
  if (env.VERCEL_ENV === 'production') return null;
  const branch = env.VERCEL_GIT_COMMIT_REF;
  if (branch === FALLBACK_BASE_BRANCH) return null;
  const fork = forkPoint(root, remote, branch);
  if (fork) {
    log(`Comparing against where this branch left ${FALLBACK_BASE_BRANCH}, ${fork.slice(0, 7)}`);
    return fork;
  }
  return null;
};

export const decide = ({ root, appDir, env, log = console.log }) => {
  if (!env.VERCEL) {
    log('Not running on Vercel, building');
    return BUILD;
  }

  const branch = env.VERCEL_GIT_COMMIT_REF ?? '';
  const isProduction = env.VERCEL_ENV === 'production';
  const hasPullRequest = Boolean(env.VERCEL_GIT_PULL_REQUEST_ID);

  if (!isProduction && !hasPullRequest && !ALWAYS_PREVIEW_BRANCHES.includes(branch)) {
    log(`Skipping: ${branch} has no open pull request`);
    return SKIP;
  }

  const base = resolveBase(root, env, log);
  if (!base) {
    log('No commit to compare against, building');
    return BUILD;
  }

  let changed;
  try {
    changed = git(root, ['diff', '--name-only', base, 'HEAD']).split('\n').filter(Boolean);
  } catch {
    log('Could not diff against the base commit, building');
    return BUILD;
  }

  const result = appScope({ root, base, appDir, changed });
  log(`${result.affected ? 'Building' : 'Skipping'}: ${result.reason}`);
  return result.affected ? BUILD : SKIP;
};

const isMain = process.argv[1] && import.meta.filename === process.argv[1];
if (isMain) {
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const appDir = relative(root, process.cwd());
  process.exit(decide({ root, appDir, env: process.env }));
}
