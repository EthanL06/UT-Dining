import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

interface Finding {
  file: string;
  line: number;
  message: string;
}

const ROOT_AGENTS_BUDGET = 12_000;

const findings: Finding[] = [];
const report = (file: string, line: number, message: string) =>
  findings.push({ file, line, message });

const listFiles = (dir: string, match: (path: string) => boolean): string[] => {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.git')) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...listFiles(path, match));
    else if (match(path)) out.push(path);
  }
  return out;
};

const lines = (file: string) => readFileSync(file, 'utf8').split('\n');

const PINNED = /@[0-9a-f]{40} # v\S+\s*$/;

const checkUses = (file: string, text: string[]) => {
  text.forEach((line, index) => {
    const match = line.match(/^\s*(?:-\s+)?uses:\s*(\S+)/);
    if (!match) return;
    const target = match[1] ?? '';
    if (target.startsWith('./') || target.startsWith('docker://')) return;
    if (!PINNED.test(line)) {
      report(
        file,
        index + 1,
        `pin ${target.split('@')[0]} to a commit SHA with a trailing "# vN" marker so Renovate can update it`,
      );
    }
  });
};

const checkWorkflow = (file: string) => {
  const text = lines(file);
  if (!text.some((line) => /^permissions:/.test(line))) {
    report(file, 1, 'add a top-level permissions block ({} when each job declares its own)');
  }
  const jobsAt = text.findIndex((line) => /^jobs:\s*$/.test(line));
  if (jobsAt >= 0) {
    const jobs: { name: string; start: number; end: number }[] = [];
    for (let i = jobsAt + 1; i < text.length; i++) {
      const line = text[i] ?? '';
      if (/^\S/.test(line)) break;
      const job = line.match(/^ {2}([\w-]+):\s*$/);
      if (job) {
        const previous = jobs.at(-1);
        if (previous) previous.end = i;
        jobs.push({ name: job[1] ?? '', start: i, end: text.length });
      }
    }
    for (const job of jobs) {
      const body = text.slice(job.start + 1, job.end);
      const reusable = body.some((line) => /^ {4}uses:/.test(line));
      if (!reusable && !body.some((line) => /^ {4}timeout-minutes:/.test(line))) {
        report(file, job.start + 1, `job ${job.name} needs timeout-minutes`);
      }
    }
  }
  checkUses(file, text);
};

const checkWorkflows = () => {
  for (const file of listFiles('.github/workflows', (p) => /\.ya?ml$/.test(p))) checkWorkflow(file);
  for (const file of listFiles('.github/actions', (p) => /\.ya?ml$/.test(p)))
    checkUses(file, lines(file));
};

const checkVaultSecrets = () => {
  const specFile = 'supabase/vault-secrets.json';
  const known = existsSync(specFile)
    ? new Set(Object.keys(JSON.parse(readFileSync(specFile, 'utf8')) as Record<string, unknown>))
    : new Set<string>();
  const pattern = /from\s+vault\.decrypted_secrets\s+where\s+name\s*=\s*'([a-z0-9_]+)'/gi;
  for (const file of listFiles('supabase/migrations', (p) => p.endsWith('.sql'))) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(pattern)) {
      const name = match[1] ?? '';
      if (known.has(name)) continue;
      const line = text.slice(0, match.index).split('\n').length;
      report(
        file,
        line,
        `Vault secret ${name} needs an entry in ${specFile} (what uses it, how dev gets it)`,
      );
      known.add(name);
    }
  }
};

const checkCiLogsCoverage = () => {
  const file = '.github/workflows/ci-logs.yml';
  if (!existsSync(file)) return;
  const text = readFileSync(file, 'utf8');
  const block = /workflows:\n((?:\s+- .+\n)+)/.exec(text)?.[1] ?? '';
  const listed = new Set(
    [...block.matchAll(/- ['"]?(.+?)['"]?\s*$/gm)].map((match) => match[1] ?? ''),
  );
  for (const workflow of listFiles('.github/workflows', (p) => /\.ya?ml$/.test(p))) {
    if (workflow === file) continue;
    const name = /^name:\s*['"]?(.+?)['"]?\s*$/m.exec(readFileSync(workflow, 'utf8'))?.[1];
    if (name && !listed.has(name)) {
      report(
        file,
        1,
        `add '${name}' (${workflow}) to workflow_run.workflows so its failed logs are saved`,
      );
    }
  }
};

const checkEdgeFunctionPins = () => {
  for (const file of listFiles('supabase/functions', (p) => /\.tsx?$/.test(p))) {
    lines(file).forEach((line, index) => {
      for (const match of line.matchAll(/['"](jsr:@supabase\/[\w-]+)(@[^/'"]*)?/g)) {
        const version = match[2] ?? '';
        if (!/^@\d+\.\d+\.\d+$/.test(version)) {
          report(
            file,
            index + 1,
            `import ${match[1]} at an exact version (${match[1]}@2.120.0) so Renovate keeps it current`,
          );
        }
      }
    });
  }
};

const MAKE_TARGETS = new Set(
  lines('Makefile')
    .map((line) => line.match(/^([a-z][\w-]*):/)?.[1])
    .filter((target): target is string => Boolean(target)),
);

const AGENT_DOCS = [
  'AGENTS.md',
  ...['mobile', 'dashboard', 'website', 'scraper', 'cli'].map((app) => `apps/${app}/AGENTS.md`),
  ...listFiles('.agents', (p) => p.endsWith('.md')),
].filter((file) => existsSync(file));

const ROOTS = /^(apps|packages|scripts|supabase|biome-plugins|\.agents|\.github)\//;

const TRACKED = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n');

const ignored = (path: string): boolean => {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', path]);
    return true;
  } catch {
    return false;
  }
};

const resolvePath = (doc: string, ref: string): boolean => {
  const clean = ref.replace(/[#?].*$/, '').replace(/[),.:;]+$/, '');
  if (clean.startsWith('node_modules/')) return true;
  if (ROOTS.test(clean)) return existsSync(clean) || ignored(clean) || ignored(`${clean}/`);
  const appDir = doc.match(/^(apps\/[\w-]+)\//)?.[1];
  if (appDir && /^[\w.-]+\/[\w./[\]()+-]+\.\w+$/.test(clean)) {
    return TRACKED.some((path) => path.startsWith(`${appDir}/`) && path.endsWith(`/${clean}`));
  }
  return true;
};

const checkAgentDocs = () => {
  for (const doc of AGENT_DOCS) {
    lines(doc).forEach((line, index) => {
      for (const match of line.matchAll(/`([^`\n]+)`/g)) {
        const token = (match[1] ?? '').trim();
        const make = token.match(/^make ([a-z][\w-]*[a-z0-9])(?:\s|$)/);
        if (make?.[1] && !MAKE_TARGETS.has(make[1])) {
          report(doc, index + 1, `\`make ${make[1]}\` is not a Makefile target`);
          continue;
        }
        if (/\s|[*<>{}$]|\.\.\./.test(token) || !token.includes('/')) continue;
        if (!resolvePath(doc, token)) report(doc, index + 1, `${token} does not exist`);
      }
    });
  }
  const size = statSync('AGENTS.md').size;
  if (size > ROOT_AGENTS_BUDGET) {
    report(
      'AGENTS.md',
      1,
      `root AGENTS.md is ${size} bytes, over its ${ROOT_AGENTS_BUDGET} byte budget. Turn the new rule into a lint, test or script check instead of prose`,
    );
  }
};

const checkWebsitePaths = () => {
  if (!existsSync('apps/website/app/privacy-policy/page.tsx')) {
    report(
      'apps/website/app/privacy-policy',
      1,
      'the App Store links to https://utdining.app/privacy-policy/, so this route must stay',
    );
  }
  const aasa = 'apps/website/public/.well-known/apple-app-site-association';
  if (!existsSync(aasa)) {
    report(aasa, 1, 'iOS reads this file to open share links in the app, so it must stay here');
    return;
  }
  try {
    const parsed = JSON.parse(readFileSync(aasa, 'utf8')) as { applinks?: unknown };
    if (!parsed.applinks) report(aasa, 1, 'apple-app-site-association needs an applinks section');
  } catch {
    report(aasa, 1, 'apple-app-site-association must be valid JSON');
  }
};

const checkViewFunctions = () => {
  for (const file of listFiles('apps/mobile/utils', (path) => /View\.ts$/.test(path))) {
    const test = file.replace(/\.ts$/, '.test.ts');
    if (!existsSync(test)) {
      report(file, 1, `view function needs a test next to it (${test})`);
      continue;
    }
    if (
      /'loading'/.test(readFileSync(file, 'utf8')) &&
      !/loading/.test(readFileSync(test, 'utf8'))
    ) {
      report(test, 1, "test the view function's loading case, so loading never looks empty");
    }
  }
};

checkWorkflows();
checkVaultSecrets();
checkCiLogsCoverage();
checkViewFunctions();
checkEdgeFunctionPins();
checkAgentDocs();
checkWebsitePaths();

for (const finding of findings) {
  process.stderr.write(`${finding.file}:${finding.line}: ${finding.message}\n`);
}
process.exit(findings.length === 0 ? 0 : 1);
