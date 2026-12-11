import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import ts from 'typescript';
import { copyText, INTERNAL_COPY } from '../dev/ui-copy-rules.ts';

export const MODEL = 'opus';
const MAX_STRINGS = 200;
const COPY_FILE = /^apps\/(mobile\/(app|components|widgets)|website\/(app|components))\/.*\.tsx$/;

export interface CopyString {
  id: number;
  file: string;
  line: number;
  text: string;
}

export interface Finding {
  id: number;
  rule: string;
  suggestion: string;
}

export const isCopyFile = (file: string) =>
  COPY_FILE.test(file) && !INTERNAL_COPY.some((pattern) => pattern.test(file));

export const copyStrings = (file: string, source: string): { text: string; line: number }[] => {
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: { text: string; line: number }[] = [];
  const visit = (node: ts.Node) => {
    const text = copyText(node);
    if (text !== null && /[A-Za-z]{2}/.test(text)) {
      found.push({
        text,
        line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
};

export const newStrings = (
  files: { file: string; before: string; after: string }[],
): CopyString[] => {
  const result: CopyString[] = [];
  for (const { file, before, after } of files) {
    const old = new Set(copyStrings(file, before).map((entry) => entry.text));
    const seen = new Set<string>();
    for (const entry of copyStrings(file, after)) {
      if (old.has(entry.text) || seen.has(entry.text)) continue;
      seen.add(entry.text);
      result.push({ id: result.length + 1, file, ...entry });
    }
  }
  return result.slice(0, MAX_STRINGS);
};

export const copyRules = (agents: string): string => {
  const start = agents.indexOf('## App copy');
  if (start === -1) throw new Error('AGENTS.md has no "## App copy" section');
  const rest = agents.slice(start);
  const next = rest.indexOf('\n## ', 1);
  return next === -1 ? rest : rest.slice(0, next);
};

export const systemPrompt = (rules: string) =>
  [
    'You review new user-facing strings in UT Dining, an iOS app and website that show UT Austin students dining hall menus.',
    'Judge each string only against the rules below. Flag a string only when it clearly breaks one; most strings are fine, and an empty list is a good answer.',
    'Strings come from code, so a fragment like a single row label or button word is normal. Product names (Nearby Menus, Meal Plan, Year in Food) and place names are fine.',
    'For each flag, name the rule in a few words and give a rewrite that follows every rule.',
    '',
    rules,
  ].join('\n');

export const userPrompt = (strings: CopyString[]) =>
  strings.map((entry) => `${entry.id}. (${entry.file}) ${JSON.stringify(entry.text)}`).join('\n');

export const plain = (text: unknown, max = 300): string =>
  String(text)
    .replace(/[\p{Cc}`|<>]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

export const validFindings = (value: unknown): Finding[] => {
  const findings = (value as { findings?: unknown } | null)?.findings;
  if (!Array.isArray(findings)) return [];
  return findings
    .filter(
      (finding): finding is Finding =>
        typeof finding?.id === 'number' &&
        typeof finding?.rule === 'string' &&
        typeof finding?.suggestion === 'string',
    )
    .map((finding) => ({
      id: finding.id,
      rule: plain(finding.rule, 120),
      suggestion: plain(finding.suggestion),
    }));
};

export const annotation = (entry: CopyString, finding: Finding) =>
  `::warning file=${entry.file},line=${entry.line},title=Copy review::${plain(finding.rule, 120)}. Try: ${plain(finding.suggestion)}`;

const FINDINGS_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          rule: { type: 'string' },
          suggestion: { type: 'string' },
        },
        required: ['id', 'rule', 'suggestion'],
        additionalProperties: false,
      },
    },
  },
  required: ['findings'],
  additionalProperties: false,
} as const;

interface CliResult {
  is_error?: boolean;
  result?: string;
  structured_output?: unknown;
}

export const parseCliOutput = (stdout: string): Finding[] => {
  const output = JSON.parse(stdout) as CliResult;
  if (output.is_error) throw new Error(plain(output.result ?? 'Claude Code reported an error'));
  if (output.structured_output !== undefined) return validFindings(output.structured_output);
  const text = output.result ?? '';
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return validFindings(json ? JSON.parse(json) : null);
};

const review = (strings: CopyString[], rules: string): Finding[] => {
  const run = spawnSync(
    'claude',
    [
      '-p',
      '--model',
      MODEL,
      '--output-format',
      'json',
      '--json-schema',
      JSON.stringify(FINDINGS_SCHEMA),
      '--system-prompt',
      systemPrompt(rules),
      '--tools',
      '',
      '--strict-mcp-config',
      '--disable-slash-commands',
      '--no-session-persistence',
    ],
    {
      cwd: tmpdir(),
      input: userPrompt(strings),
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      timeout: 10 * 60 * 1000,
    },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`claude exited with ${run.status}: ${plain(run.stderr)}`);
  return parseCliOutput(run.stdout);
};

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 });

const show = (ref: string, file: string) => {
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], {
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
};

const summary = (line: string) => {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, `${line}\n`);
};

const output = (name: string, value: string) => {
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${name}=${value}\n`);
};

const main = () => {
  const base = process.argv[2] ?? 'origin/staging';
  const countOnly = process.argv.includes('--count');
  const mergeBase = git('merge-base', base, 'HEAD').trim();
  const files = git('diff', '--name-only', '--diff-filter=AM', mergeBase, 'HEAD')
    .split('\n')
    .filter(isCopyFile)
    .map((file) => ({ file, before: show(mergeBase, file), after: readFileSync(file, 'utf8') }));
  const strings = newStrings(files);
  output('strings', String(strings.length));
  if (strings.length === 0) {
    process.stdout.write('No new or changed app or website copy, so nothing to review.\n');
    return;
  }
  if (countOnly) {
    process.stdout.write(`${strings.length} new or changed string(s) to review.\n`);
    return;
  }
  if (!process.env.CLAUDE_CODE_OAUTH_TOKEN) {
    process.stdout.write(
      `::notice title=Copy review::${strings.length} new string(s), but CLAUDE_CODE_OAUTH_TOKEN is not set, so the review was skipped.\n`,
    );
    return;
  }
  try {
    const findings = review(strings, copyRules(readFileSync('AGENTS.md', 'utf8')));
    const byId = new Map(strings.map((entry) => [entry.id, entry]));
    summary(`## Copy review\n\n${strings.length} new string(s), ${findings.length} flagged.\n`);
    for (const finding of findings) {
      const entry = byId.get(finding.id);
      if (!entry) continue;
      process.stdout.write(`${annotation(entry, finding)}\n`);
      summary(
        `- ${entry.file}:${entry.line} "${plain(entry.text)}": ${finding.rule}. Try: "${finding.suggestion}"`,
      );
    }
    process.stdout.write(`Reviewed ${strings.length} string(s), ${findings.length} flagged.\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stdout.write(`::warning title=Copy review::The review did not run: ${message}\n`);
  }
};

if (import.meta.url === `file://${process.argv[1]}`) main();
