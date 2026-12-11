import { readFileSync } from 'node:fs';

const ISSUE_LINK =
  /\b(close[sd]?|fix(e[sd])?|resolve[sd]?)\s+(([\w.-]+\/[\w.-]+)?#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)/i;
const NO_ISSUE = /^\s*no issue:\s*\S/im;
const UI_FILE =
  /^apps\/(mobile\/(app|components|widgets)\/.*\.tsx|website\/(app|components)\/.*\.(tsx|css)|dashboard\/(app|components)\/.*\.(tsx|css))$/;
const IMAGE = /<img\s|!\[[^\]]*\]\(/i;
const NO_VISUAL = /no visual changes?/i;
const PRIVACY_POLICY = 'apps/website/content/privacy-policy.md';
const NO_PRIVACY_CHANGE = /^\s*privacy policy:\s*\S/im;
const DATA_FILE = /^apps\/(mobile|website)\/(?!.*\.test\.tsx?$).*\.tsx?$/;
const DATA_CALL =
  /\.(capture|identify|register|setPersonProperties|insert|upsert)\(|method:\s*['"](POST|PUT|PATCH)['"]/;
const FEATURE_TITLE = /^feat(\((mobile|website)\))?!?:/;
const NO_FEATURE_CHANGE = /^\s*features list:\s*\S/im;

export interface PullRequest {
  body: string;
  author: string;
  authorType: string;
  base: string;
  labels: string[];
  files: string[];
  title?: string;
  added?: string[];
}

export const addedLines = (diff: string): string[] => {
  const lines: string[] = [];
  let file = '';
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) file = line.replace(/^\+\+\+ (b\/)?/, '');
    else if (line.startsWith('+')) lines.push(`${file}\t${line.slice(1)}`);
  }
  return lines;
};

export const patchLines = (file: string, patch: string | undefined): string[] =>
  (patch ?? '')
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .map((line) => `${file}\t${line.slice(1)}`);

const dataUse = (added: string[]): string[] =>
  added
    .map((entry) => entry.split('\t'))
    .filter(([file, line]) => DATA_FILE.test(file ?? '') && DATA_CALL.test(line ?? ''))
    .map(([file]) => file ?? '');

export const screenshotsSection = (body: string): string | null => {
  const match = /^#{2,3}\s*screenshots?\b.*$/im.exec(body);
  if (!match) return null;
  const rest = body.slice(match.index + match[0].length);
  const next = /^#{1,2}\s/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
};

export const checkPullRequest = (pr: PullRequest): string[] => {
  if (pr.authorType === 'Bot' || pr.author.endsWith('[bot]') || pr.base === 'main') return [];
  const problems: string[] = [];
  if (!ISSUE_LINK.test(pr.body) && !NO_ISSUE.test(pr.body)) {
    problems.push(
      'Link the GitHub issue this PR handles ("Closes #123"), or add a line "No issue: <why>" when there is none.',
    );
  }
  const ui = pr.files.filter((file) => UI_FILE.test(file));
  if (ui.length > 0) {
    const section = screenshotsSection(pr.body);
    const pending = pr.labels.includes('screenshots');
    if (section === null) {
      problems.push(
        `This PR changes UI (${ui.slice(0, 3).join(', ')}${ui.length > 3 ? ', …' : ''}), so the body needs a "## Screenshots" section: images inline, "No visual changes", or the screenshots label while CI takes them.`,
      );
    } else if (!IMAGE.test(section) && !NO_VISUAL.test(section) && !pending) {
      problems.push(
        'The Screenshots section has no images. Embed them inline (make pr-screenshots, or the screenshots label for CI), or write "No visual changes".',
      );
    }
  }
  const sends = [...new Set(dataUse(pr.added ?? []))];
  if (sends.length > 0 && !pr.files.includes(PRIVACY_POLICY) && !NO_PRIVACY_CHANGE.test(pr.body)) {
    problems.push(
      `This PR adds code that records or sends data (${sends.slice(0, 3).join(', ')}). Update ${PRIVACY_POLICY} (Last Updated date and summary tiles too), or add a line "Privacy policy: no change, <why>".`,
    );
  }
  if (
    pr.title !== undefined &&
    FEATURE_TITLE.test(pr.title) &&
    !pr.files.includes('README.md') &&
    !NO_FEATURE_CHANGE.test(pr.body)
  ) {
    problems.push(
      'A feat PR updates the Features list in README.md (and the steps of any blog post it changes), or adds a line "Features list: no change, <why>".',
    );
  }
  return problems;
};

interface PullRequestEvent {
  pull_request: {
    title: string;
    body: string | null;
    user: { login: string; type: string };
    base: { ref: string };
    labels: { name: string }[];
  };
}

const main = () => {
  const [filesPath, eventPath, addedPath] = process.argv.slice(2);
  if (!filesPath || !eventPath) {
    process.stderr.write(
      'Usage: node scripts/ci/pr-body.ts <changed files list> <pull_request event JSON> [added lines]\n',
    );
    process.exit(2);
  }
  const files = readFileSync(filesPath, 'utf8').split('\n').filter(Boolean);
  const { pull_request: pr } = JSON.parse(readFileSync(eventPath, 'utf8')) as PullRequestEvent;
  const problems = checkPullRequest({
    body: pr.body ?? '',
    author: pr.user.login,
    authorType: pr.user.type,
    base: pr.base.ref,
    labels: pr.labels.map((label) => label.name),
    files,
    title: pr.title,
    added: addedPath ? readFileSync(addedPath, 'utf8').split('\n').filter(Boolean) : [],
  });
  for (const problem of problems) process.stdout.write(`::error::${problem}\n`);
  if (problems.length === 0) {
    process.stdout.write('PR body links its issue and has the screenshots it needs.\n');
  }
  process.exit(problems.length > 0 ? 1 : 0);
};

if (import.meta.url === `file://${process.argv[1]}`) main();
