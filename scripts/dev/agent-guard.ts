import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const PROD_REF = 'yrmylgizphirqqkzgbth';

export type Verdict = { decision: 'deny' | 'ask'; reason: string };

export interface Context {
  platform: string;
  linkedRef: string | null;
}

interface Rule {
  when: (command: string, context: Context) => boolean;
  verdict: (command: string, context: Context) => Verdict;
}

const has = (command: string, pattern: RegExp) => pattern.test(command);
const DRY_RUN = /--dry-run\b|\bdry_run=true\b/;

const deny = (reason: string): Verdict => ({ decision: 'deny', reason });
const ask = (reason: string): Verdict => ({ decision: 'ask', reason });

const RULES: Rule[] = [
  {
    when: (command) =>
      has(command, /\bgit\s+push\b/) &&
      (has(command, /\s(--force|-f)\b|--force-with-lease|\s\+\S/) ||
        has(command, /\s(HEAD:)?(main|staging)(\s|$)/)),
    verdict: () =>
      deny(
        'No force-push and no direct push to main or staging. Push your own branch and merge through a PR with make merge-pr after Ethan says yes.',
      ),
  },
  {
    when: (command) => has(command, /--no-verify\b|\bLEFTHOOK=0\b|\bALLOW_PROTECTED_PUSH\b/),
    verdict: () => deny('Hooks are the checks. Fix what they report instead of skipping them.'),
  },
  {
    when: (command) => has(command, /\bsupabase\s+link\b/) && command.includes(PROD_REF),
    verdict: () =>
      deny(
        'Agents never link the production Supabase project. Ethan links prod himself; use the dev project (make db-push-dev) for your work.',
      ),
  },
  {
    when: (command, context) =>
      has(command, /\bsupabase\s+db\s+push\b/) &&
      !DRY_RUN.test(command) &&
      (context.linkedRef === PROD_REF || command.includes(PROD_REF)),
    verdict: () =>
      ask(
        'This folder is linked to PRODUCTION Supabase. Prod migrations need Ethan to see supabase db push --dry-run and say yes first.',
      ),
  },
  {
    when: (command) =>
      has(command, /\bnotifications\s+send\b/) &&
      has(command, /--send\b/) &&
      !has(command, /--device\b/),
    verdict: (command) =>
      ask(
        `This push goes to every phone${command.includes('--prod') ? ' on production (about 5,000 people)' : ''}. Send it only after Ethan approved this exact title and body. Test with --device <id>.`,
      ),
  },
  {
    when: (command) =>
      has(command, /\bpnpm\b.*\badmin\b/) && has(command, /--prod\b/) && !DRY_RUN.test(command),
    verdict: () =>
      ask(
        'This writes production data. Show Ethan the --dry-run output and wait for his yes before running it without --dry-run.',
      ),
  },
  {
    when: (command, context) =>
      context.platform === 'darwin' && has(command, /\beas(-cli(@\S+)?)?\s+build\b/),
    verdict: () =>
      deny(
        "No builds on Ethan's Mac. iOS builds run on GitHub's macOS runners: gh workflow run ios-build.yml.",
      ),
  },
  {
    when: (command) => has(command, /\beas(-cli(@\S+)?)?\s+build\b/) && !has(command, /--local\b/),
    verdict: () =>
      ask(
        "EAS cloud builds come out of the free plan's 15 a month. Builds run on GitHub's macOS runners instead: gh workflow run ios-build.yml.",
      ),
  },
  {
    when: (command) => has(command, /\beas(-cli(@\S+)?)?\s+submit\b/),
    verdict: () => ask("App Store submissions go through release.yml from main, with Ethan's OK."),
  },
  {
    when: (command) =>
      !DRY_RUN.test(command) &&
      (has(command, /\beas(-cli(@\S+)?)?\s+update\b.*--(channel|branch)[\s=]+production\b/) ||
        has(command, /\bota-publish\b.*CHANNEL=production\b/) ||
        has(command, /\bota-production\.yml\b/)),
    verdict: () =>
      ask(
        "This publishes an update to every App Store install. It needs Ethan's OK and comes only from main.",
      ),
  },
  {
    when: (command) => has(command, /\bworkflow\s+run\s+release\.yml\b/),
    verdict: () => ask('Releases go to the App Store. Run one only after Ethan says yes.'),
  },
  {
    when: (command) =>
      has(command, /\bload-test\b|load-test\.yml/) && has(command, /\b(peak|stress)\b/),
    verdict: () =>
      ask(
        "Peak and stress load tests use hundreds of MB of dev egress and need Ethan's OK each time.",
      ),
  },
];

const segments = (command: string) =>
  command
    .split(/&&|\|\||;|\n|\|/)
    .map((part) => part.trim())
    .filter(Boolean);

export const guard = (command: string, context: Context): Verdict | null => {
  for (const part of segments(command)) {
    for (const rule of RULES) if (rule.when(part, context)) return rule.verdict(part, context);
  }
  return null;
};

const linkedRef = (start: string): string | null => {
  for (let dir = start; ; dir = dirname(dir)) {
    const file = join(dir, 'supabase', '.temp', 'project-ref');
    if (existsSync(file)) return readFileSync(file, 'utf8').trim();
    if (dirname(dir) === dir) return null;
  }
};

interface HookInput {
  tool_name?: string;
  tool_input?: { command?: string };
  cwd?: string;
}

const main = () => {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}') as HookInput;
  const command = input.tool_input?.command;
  if (input.tool_name !== 'Bash' || !command) return;
  const dir = input.cwd ?? process.cwd();
  const verdict = guard(command, { platform: process.platform, linkedRef: linkedRef(dir) });
  if (!verdict) return;
  process.stdout.write(
    `${JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: verdict.decision,
        permissionDecisionReason: verdict.reason,
      },
    })}\n`,
  );
};

if (import.meta.url === `file://${process.argv[1]}`) main();
