import { fileURLToPath } from 'node:url';
import { dependencyChangeAffects, isLockfileCovered } from './deps-scope.mjs';

const MOBILE_RUNTIME_PREFIXES = [
  'apps/mobile/',
  'packages/core/',
  'packages/fonts/',
  'packages/food-icons/',
  'packages/supabase/',
];

const MOBILE_IMPORTERS = [
  'apps/mobile',
  'packages/core',
  'packages/fonts',
  'packages/food-icons',
  'packages/supabase',
];

const EXTRA_PATHS = {
  preview: [
    'scripts/ci/mobile-preview.sh',
    'scripts/ci/mobile-affected.mjs',
    'scripts/ci/deps-scope.mjs',
    'apps/updates/scripts/publish.sh',
    'apps/updates/scripts/publish.ts',
    '.github/workflows/mobile-preview.yml',
    '.node-version',
  ],
  e2e: [
    'apps/mobile/e2e/',
    'scripts/qa/',
    'scripts/dev/sample/',
    'scripts/ci/find-artifact.sh',
    'scripts/ci/mobile-affected.mjs',
    'scripts/ci/deps-scope.mjs',
    '.github/workflows/mobile-e2e.yml',
    '.github/actions/ios-sim-app/',
    '.node-version',
  ],
  screenshots: [
    'apps/mobile/e2e/screenshots.txt',
    'apps/mobile/e2e/subflows/',
    'scripts/qa/',
    'scripts/dev/sample/',
    'scripts/ci/mobile-affected.mjs',
    'scripts/ci/deps-scope.mjs',
    '.github/workflows/mobile-screenshots.yml',
    '.github/actions/ios-sim-app/',
    '.node-version',
  ],
};

const COMPARE_FILES_CAP = 300;
const LOCKFILE_FILES = ['pnpm-lock.yaml', 'pnpm-workspace.yaml', 'package.json'];

const isTestOrDocFile = (relPath) =>
  /\.(test|spec)\.[cm]?[jt]sx?$/.test(relPath) || /\.md$/i.test(relPath);

const matchesPrefixList = (file, list) =>
  list.some((prefix) => (prefix.endsWith('/') ? file.startsWith(prefix) : file === prefix));

export const classifyChangedFiles = ({ changed, mode = 'preview' }) => {
  const extras = EXTRA_PATHS[mode] ?? [];
  const lockfileHits = [];
  for (const file of changed) {
    if (matchesPrefixList(file, extras)) {
      return { status: 'affected', reason: `workflow/script changed: ${file}` };
    }
    if (file === 'apps/mobile/e2e' || file.startsWith('apps/mobile/e2e/')) {
      continue;
    }
    if (MOBILE_RUNTIME_PREFIXES.some((prefix) => file.startsWith(prefix))) {
      if (isTestOrDocFile(file)) continue;
      return { status: 'affected', reason: `mobile runtime file changed: ${file}` };
    }
    if (isLockfileCovered(file)) {
      lockfileHits.push(file);
    }
  }
  if (lockfileHits.length === 0) {
    return {
      status: 'unaffected',
      reason: `none of ${changed.length} changed files affect mobile (${mode})`,
    };
  }
  if (lockfileHits.some((file) => file.startsWith('patches/'))) {
    return { status: 'affected', reason: `patch changed: ${lockfileHits.join(', ')}` };
  }
  return { status: 'check-lockfile', reason: `only lockfile/manifest files changed` };
};

const apiHeaders = (token, raw = false) => {
  const headers = {
    Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'ut-dining-ci',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

const fetchRawFile = async ({ repo, ref, file, token, fetcher }) => {
  const url = `https://api.github.com/repos/${repo}/contents/${file}?ref=${encodeURIComponent(ref)}`;
  const res = await fetcher(url, { headers: apiHeaders(token, true) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${file}@${ref}`);
  return await res.text();
};

const fetchSide = async ({ repo, ref, token, fetcher }) => {
  const [lockfile, workspace, manifest] = await Promise.all(
    LOCKFILE_FILES.map((file) => fetchRawFile({ repo, ref, file, token, fetcher })),
  );
  return { lockfile, workspace, manifest };
};

export const checkAffectedViaApi = async ({
  repo,
  base,
  head,
  mode = 'preview',
  token = '',
  fetcher = fetch,
}) => {
  if (!repo || !base || !head || /^0+$/.test(base)) {
    return { affected: true, reason: 'missing compare refs, falling back to full run' };
  }
  const url = `https://api.github.com/repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`;
  let data;
  try {
    const res = await fetcher(url, { headers: apiHeaders(token, false) });
    if (!res.ok) {
      return {
        affected: true,
        reason: `compare API returned HTTP ${res.status}, falling back to full run`,
      };
    }
    data = await res.json();
  } catch (err) {
    return {
      affected: true,
      reason: `compare API error (${err instanceof Error ? err.message : String(err)}), falling back to full run`,
    };
  }

  const files = Array.isArray(data?.files) ? data.files : null;
  if (!files) {
    return {
      affected: true,
      reason: 'compare API returned no file list, falling back to full run',
    };
  }
  if (files.length >= COMPARE_FILES_CAP) {
    return {
      affected: true,
      reason: `compare returned ${files.length}+ files (API cap), falling back to full run`,
    };
  }

  const changed = files.map((f) => f.filename).filter((name) => typeof name === 'string');
  const verdict = classifyChangedFiles({ changed, mode });
  if (verdict.status === 'affected') return { affected: true, reason: verdict.reason };
  if (verdict.status === 'unaffected') return { affected: false, reason: verdict.reason };

  try {
    const baseRef = data?.merge_base_commit?.sha || base;
    const [baseSide, headSide] = await Promise.all([
      fetchSide({ repo, ref: baseRef, token, fetcher }),
      fetchSide({ repo, ref: head, token, fetcher }),
    ]);
    return dependencyChangeAffects({
      base: baseSide,
      head: headSide,
      importers: MOBILE_IMPORTERS,
    });
  } catch (err) {
    return {
      affected: true,
      reason: `lockfile fetch error (${err instanceof Error ? err.message : String(err)}), falling back to full run`,
    };
  }
};

const runCli = async () => {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const envMap = new Map(Object.entries(process.env));
  const mode = flag('--mode') ?? 'preview';
  const base = flag('--base') ?? '';
  const head = flag('--head') ?? '';
  const repo = flag('--repo') ?? envMap.get('GITHUB_REPOSITORY') ?? '';
  const token = envMap.get('GH_TOKEN') ?? envMap.get('GITHUB_TOKEN') ?? '';
  const result = await checkAffectedViaApi({ repo, base, head, mode, token });
  process.stderr.write(`mobile-affected (${mode}): ${result.reason}\n`);
  process.stdout.write(`${result.affected}\n`);
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  await runCli();
}
