import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

type Report = (file: string, line: number, message: string) => void;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((path) => path && existsSync(path));

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '');

const NEXT_BLOCK = /<!-- BEGIN:nextjs-[\w-]+ -->[\s\S]*?<!-- END:nextjs-[\w-]+ -->/g;
const ownBytes = (file: string) => Buffer.byteLength(read(file).replace(NEXT_BLOCK, ''));

export const BUDGETS = {
  root: 6_500,
  app: 3_000,
  topic: 4_500,
  skill: 5_000,
  total: 42_000,
};

const ROOT = 'AGENTS.md';
const APP_DOCS = files.filter((path) => /^apps\/[\w-]+\/AGENTS\.md$/.test(path));
const AGENTS_DIR = files.filter((path) => path.startsWith('.agents/'));
const RUNBOOK_TOPICS = AGENTS_DIR.filter((path) => /^\.agents\/runbook\/[^/]+\.md$/.test(path));
const SKILLS = AGENTS_DIR.filter((path) => path.endsWith('/SKILL.md'));
export const AGENT_TEXT = [ROOT, ...APP_DOCS, ...AGENTS_DIR.filter((p) => p.endsWith('.md'))];

const ARCHIVE = 'git history is the archive and GitHub issues hold plans and checklists';
const PLAN_DIR =
  /(^|\/)(plans?|archives?|roadmaps?|proposals?|rfcs?|notes|drafts?|cutovers?|handoffs?|decisions)\//i;
const PLAN_FILE =
  /^(.*[-_.])?(plans?|roadmap|todo|cutover|handoff|notes|archive|proposal|rfc|retro|postmortem)([-_.].*)?\.mdx?$/i;
const AGENTS_ALLOWED =
  /^\.agents\/(runbook\.md|runbook\/[a-z0-9-]+\.md|skills\/[a-z0-9-]+\/SKILL\.md|agent-permissions\.json)$/;
const IMAGE = /\.(png|jpe?g|gif|webp|heic)$/i;
const IMAGE_HOMES =
  /^(apps\/(website|dashboard)\/public\/|apps\/website\/app\/|apps\/mobile\/assets\/|packages\/food-icons\/icons\/)/;

const checkNoPlans = (report: Report) => {
  for (const path of files) {
    if (PLAN_DIR.test(path)) report(path, 1, `no plan or archive folders in the repo: ${ARCHIVE}`);
    else if (PLAN_FILE.test(basename(path)))
      report(path, 1, `no plan, notes or archive files in the repo: ${ARCHIVE}`);
    if (path.startsWith('.agents/') && !AGENTS_ALLOWED.test(path)) {
      report(
        path,
        1,
        '.agents/ holds only runbook.md, runbook/<topic>.md, skills/<name>/SKILL.md and agent-permissions.json',
      );
    }
    if (IMAGE.test(path) && !IMAGE_HOMES.test(path)) {
      report(
        path,
        1,
        'images that ship live in an app public/ or assets/ folder. PR screenshots go to the assets/pr-<n> branch with make pr-setup IMAGES=<dir>',
      );
    }
  }
};

const links = (doc: string, target: string) => {
  const relative = target.startsWith(`${dirname(doc)}/`)
    ? target.slice(dirname(doc).length + 1)
    : target;
  const text = read(doc);
  return text.includes(target) || (dirname(doc) !== '.' && text.includes(`(${relative})`));
};

const checkReachable = (report: Report) => {
  for (const doc of [...APP_DOCS, '.agents/runbook.md']) {
    if (existsSync(doc) && !links(ROOT, doc))
      report(ROOT, 1, `${doc} is never linked from the root AGENTS.md, so no agent finds it`);
  }
  for (const topic of RUNBOOK_TOPICS) {
    if (!links('.agents/runbook.md', topic))
      report('.agents/runbook.md', 1, `${topic} is not listed in the runbook index`);
  }
  for (const claude of files.filter((path) => basename(path) === 'CLAUDE.md')) {
    if (read(claude).trim() !== '@AGENTS.md')
      report(claude, 1, 'CLAUDE.md only imports the AGENTS.md next to it: @AGENTS.md');
    if (!existsSync(`${dirname(claude)}/AGENTS.md`))
      report(claude, 1, 'CLAUDE.md without an AGENTS.md next to it');
  }
  for (const doc of APP_DOCS) {
    if (!existsSync(`${dirname(doc)}/CLAUDE.md`))
      report(doc, 1, `add ${dirname(doc)}/CLAUDE.md with @AGENTS.md so Claude Code loads it`);
  }
};

const HISTORY: [RegExp, string][] = [
  [/\b20\d\d-\d\d-\d\d\b/, 'no dates: instructions say what is true now, git log has the history'],
  [
    /(^|[\s(])#\d{2,}\b/,
    'no issue or PR numbers: link them in the PR, not in standing instructions',
  ],
  [
    /\b(same|its own|a small docs-only) PR\b.*\b(AGENTS\.md|runbook|README)\b|\b(AGENTS\.md|runbook|README)\b.*\b(same|a small docs-only) PR\b/i,
    'no rules that make every PR append to agent docs or READMEs: add a check instead',
  ],
];

const checkTimeless = (report: Report) => {
  for (const doc of AGENT_TEXT) {
    read(doc)
      .replace(NEXT_BLOCK, '')
      .split('\n')
      .forEach((line, index) => {
        for (const [pattern, message] of HISTORY) {
          if (pattern.test(line)) report(doc, index + 1, message);
        }
      });
  }
};

const checkBudgets = (report: Report) => {
  const over = (file: string, budget: number) => {
    const size = ownBytes(file);
    if (size > budget) {
      report(
        file,
        1,
        `${size} bytes, over its ${budget} byte budget. Turn the rule into a lint, test or script check, or delete prose the code already says`,
      );
    }
  };
  over(ROOT, BUDGETS.root);
  for (const doc of APP_DOCS) over(doc, BUDGETS.app);
  for (const topic of [...RUNBOOK_TOPICS, '.agents/runbook.md']) over(topic, BUDGETS.topic);
  for (const skill of SKILLS) over(skill, BUDGETS.skill);
  const total = AGENT_TEXT.reduce((sum, file) => sum + ownBytes(file), 0);
  if (total > BUDGETS.total) {
    report(ROOT, 1, `agent text is ${total} bytes in all, over the ${BUDGETS.total} byte budget`);
  }
};

const USER_DOCS = files.filter(
  (path) =>
    path === 'README.md' ||
    path.startsWith('apps/website/content/') ||
    path.startsWith('apps/website/lib/blog/'),
);

const checkUserDocs = (report: Report) => {
  for (const doc of USER_DOCS) {
    read(doc)
      .split('\n')
      .forEach((line, index) => {
        if (/session replay/i.test(line))
          report(doc, index + 1, 'PostHog session replay is off: never mention it');
      });
  }
};

const redirectPairs = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].map((match) => `${match[1]?.replace(/\/$/, '')} -> ${match[2]}`);

const checkWebsitePairs = (report: Report) => {
  const cloudflare = 'apps/website/public/_redirects';
  const next = 'apps/website/next.config.ts';
  if (existsSync(cloudflare) && existsSync(next)) {
    const a = new Set(redirectPairs(read(cloudflare), /^(\/\S*)\s+(\S+)\s+30\d/gm));
    const b = new Set(
      redirectPairs(read(next), /source:\s*'([^']+)',\s*destination:\s*'([^']+)'/g),
    );
    for (const pair of a)
      if (!b.has(pair)) report(next, 1, `redirect ${pair} is in _redirects but not next.config.ts`);
    for (const pair of b)
      if (!a.has(pair)) report(cloudflare, 1, `redirect ${pair} is in next.config.ts only`);
  }
  for (const path of files.filter((p) =>
    /^apps\/website\/app\/.*\.(dynamic|static)\.tsx$/.test(p),
  )) {
    const other = path.endsWith('.dynamic.tsx')
      ? path.replace('.dynamic.tsx', '.static.tsx')
      : path.replace('.static.tsx', '.dynamic.tsx');
    if (!existsSync(other))
      report(path, 1, `${other} is missing: server builds and the Worker serve the same routes`);
  }
};

const checkPortableProtocol = (report: Report) => {
  const file = 'apps/updates/src/protocol.ts';
  if (!existsSync(file)) return;
  read(file)
    .split('\n')
    .forEach((line, index) => {
      const source = /^\s*(?:import|export)\b.*\bfrom\s+['"]([^'"]+)['"]/.exec(line)?.[1];
      if (source && !source.startsWith('.'))
        report(
          file,
          index + 1,
          `protocol.ts runs in the Worker and in Node: no import of ${source}`,
        );
    });
};

export const checkDocs = (report: Report) => {
  checkNoPlans(report);
  checkReachable(report);
  checkTimeless(report);
  checkBudgets(report);
  checkUserDocs(report);
  checkWebsitePairs(report);
  checkPortableProtocol(report);
};
