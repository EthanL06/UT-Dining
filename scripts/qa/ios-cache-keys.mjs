import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dependencyChangeAffects,
  importerClosure,
  isLockfileCovered,
  parseLockfile,
  relevantDirs,
} from '../ci/deps-scope.mjs';

const KEY_VERSION = 'v4';
const MOBILE_IMPORTER = 'apps/mobile';
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.expo',
  'dist',
  'ios',
  'android',
  '.next',
  'build',
]);
const ALWAYS_NATIVE_PACKAGES = new Set([
  'expo',
  'react-native',
  'hermes-compiler',
  '@expo/config-plugins',
  '@expo/prebuild-config',
  'posthog-react-native',
]);
const NATIVE_MARKER_FILES = [
  'expo-module.config.json',
  'app.plugin.js',
  'app.plugin.cjs',
  'react-native.config.js',
  'react-native.config.cjs',
];
const APP_BUILD_SCRIPTS = [
  'scripts/qa/ios-sim-app.sh',
  'scripts/qa/ios-bundle-swap.mjs',
  'scripts/qa/ios-cache-keys.mjs',
];

const toPosix = (filePath) => (sep === '/' ? filePath : filePath.split(sep).join('/'));

const isTestOrDocFile = (relPath) =>
  /\.(test|spec)\.[cm]?[jt]sx?$/.test(relPath) || /\.md$/i.test(relPath);

const isMobileEnvFile = (relPath) => /(?:^|\/)\.env(?:\.|$)/.test(relPath);

export const walkFiles = (root, dir, filter) => {
  const absDir = join(root, dir);
  if (!existsSync(absDir)) return [];
  const results = [];
  const stack = [absDir];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) continue;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        const nextAbs = join(current, entry.name);
        const nextRel = toPosix(relative(root, nextAbs));
        if (filter && !filter(nextRel, true)) continue;
        stack.push(nextAbs);
      } else if (entry.isFile()) {
        const nextAbs = join(current, entry.name);
        const nextRel = toPosix(relative(root, nextAbs));
        if (filter && !filter(nextRel, false)) continue;
        results.push(nextRel);
      }
    }
  }
  return results.sort();
};

export const hashFilesList = (hash, root, files) => {
  for (const rel of files) {
    let contents;
    try {
      contents = readFileSync(join(root, rel));
    } catch {
      continue;
    }
    hash.update(`file:${rel}\0`);
    hash.update(contents);
    hash.update('\0');
  }
};

const normalizedNativeVersion = (snapshot) => {
  const withoutPeers = snapshot.split('(')[0] ?? snapshot;
  const patchMatch = snapshot.match(/patch_hash=([a-z0-9]+)/i);
  return patchMatch ? `${withoutPeers}#patch=${patchMatch[1]}` : withoutPeers;
};

const snapshotPackageName = (snapshot) => {
  if (snapshot.startsWith('importer:') || snapshot.includes('>')) return null;
  const withoutPeers = snapshot.split('(')[0] ?? snapshot;
  const at = withoutPeers.lastIndexOf('@');
  if (at <= 0) return null;
  return withoutPeers.slice(0, at);
};

const pnpmDirKey = (snapshot) => {
  const withoutPeers = snapshot.split('(')[0] ?? snapshot;
  const at = withoutPeers.lastIndexOf('@');
  if (at <= 0) return null;
  const name = withoutPeers.slice(0, at);
  const version = withoutPeers.slice(at + 1);
  return `${name.replace('/', '+')}@${version}`;
};

const indexPnpmStoreDirs = (root) => {
  const pnpmRoot = join(root, 'node_modules', '.pnpm');
  if (!existsSync(pnpmRoot)) return null;
  const byPrefix = new Map();
  for (const entry of readdirSync(pnpmRoot)) {
    const prefix = entry.split('_')[0] ?? entry;
    if (!byPrefix.has(prefix)) byPrefix.set(prefix, join(pnpmRoot, entry));
  }
  return byPrefix;
};

export const packageDirHasNativeCode = (dir) => {
  if (!existsSync(dir)) return false;
  for (const marker of NATIVE_MARKER_FILES) {
    if (existsSync(join(dir, marker))) return true;
  }
  if (existsSync(join(dir, 'ios'))) return true;
  try {
    return readdirSync(dir).some((entry) => entry.endsWith('.podspec'));
  } catch {
    return false;
  }
};

const resolveSnapshotPackageDir = (root, pnpmIndex, name, snapshot) => {
  const direct = join(root, MOBILE_IMPORTER, 'node_modules', name);
  if (existsSync(direct)) return direct;
  if (!pnpmIndex) return null;
  const prefix = pnpmDirKey(snapshot);
  if (!prefix) return null;
  const storeEntry = pnpmIndex.get(prefix);
  if (!storeEntry) return null;
  const nested = join(storeEntry, 'node_modules', name);
  return existsSync(nested) ? nested : null;
};

export const mobileLockClosure = (root) => {
  const lockPath = join(root, 'pnpm-lock.yaml');
  if (!existsSync(lockPath)) return [];
  const lock = parseLockfile(readFileSync(lockPath, 'utf8'));
  return [...importerClosure(lock, MOBILE_IMPORTER)].sort();
};

export const computeLockKey = (root) => {
  const hash = createHash('sha256');
  hash.update(`lock:${KEY_VERSION}\0`);
  for (const item of mobileLockClosure(root)) {
    hash.update(`${item}\0`);
  }
  hashFilesList(hash, root, walkFiles(root, 'patches'));
  return hash.digest('hex').slice(0, 16);
};

export const readXcodeVersion = (override) => {
  if (override !== undefined) return override;
  if (process.platform !== 'darwin') return 'non-darwin';
  try {
    return execFileSync('xcodebuild', ['-version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return 'unknown-xcode';
  }
};

export const collectNativePackages = (root) => {
  const closure = mobileLockClosure(root);
  const pnpmIndex = indexPnpmStoreDirs(root);
  const nativeEntries = new Set();
  for (const item of closure) {
    const name = snapshotPackageName(item);
    if (!name) continue;
    if (ALWAYS_NATIVE_PACKAGES.has(name)) {
      nativeEntries.add(normalizedNativeVersion(item));
      continue;
    }
    if (!pnpmIndex) {
      nativeEntries.add(normalizedNativeVersion(item));
      continue;
    }
    const dir = resolveSnapshotPackageDir(root, pnpmIndex, name, item);
    if (dir && packageDirHasNativeCode(dir)) {
      nativeEntries.add(normalizedNativeVersion(item));
    }
  }
  return [...nativeEntries].sort();
};

export const computeNativeKey = ({
  root,
  env = process.env,
  xcodeVersion,
  profile = 'sim-release',
}) => {
  const xcode = readXcodeVersion(xcodeVersion);
  const xcodeHash = createHash('sha256').update(xcode).digest('hex').slice(0, 8);
  const hash = createHash('sha256');
  hash.update(`native:${KEY_VERSION}\0`);
  hash.update(`profile:${profile}\0`);
  hash.update(`variant:${env.APP_VARIANT ?? 'development'}\0`);
  hash.update(`devUpdates:${env.DEV_UPDATES ?? ''}\0`);
  hash.update(`precompiled:${env.EXPO_USE_PRECOMPILED_MODULES ?? '1'}\0`);
  hash.update(`flavor:${env.EXPO_PRECOMPILED_FLAVOR ?? 'release'}\0`);

  const files = [
    'apps/mobile/app.config.js',
    ...walkFiles(root, 'apps/mobile/assets/icons'),
    ...walkFiles(root, 'apps/mobile/certs'),
    ...walkFiles(root, 'patches'),
  ];
  hashFilesList(hash, root, files);

  for (const entry of collectNativePackages(root)) {
    hash.update(`nativePkg:${entry}\0`);
  }

  return `${KEY_VERSION}-${xcodeHash}-${hash.digest('hex').slice(0, 16)}`;
};

export const computeAppKey = ({ root, env = process.env, xcodeVersion }) => {
  const hash = createHash('sha256');
  hash.update(`app:${KEY_VERSION}\0`);
  hash.update(`xcode:${readXcodeVersion(xcodeVersion)}\0`);
  hash.update(`lock:${computeLockKey(root)}\0`);

  const mobileFiles = walkFiles(root, 'apps/mobile', (rel, isDir) => {
    if (rel === 'apps/mobile/e2e' || rel.startsWith('apps/mobile/e2e/')) return false;
    if (isDir) return true;
    return !isTestOrDocFile(rel) && !isMobileEnvFile(rel);
  });
  const coreFiles = walkFiles(root, 'packages/core', (rel, isDir) =>
    isDir ? true : !isTestOrDocFile(rel),
  );
  const iconFiles = walkFiles(root, 'packages/food-icons', (rel, isDir) =>
    isDir ? true : !isTestOrDocFile(rel),
  );
  const fontFiles = walkFiles(root, 'packages/fonts', (rel, isDir) =>
    isDir ? true : !isTestOrDocFile(rel),
  );

  hashFilesList(hash, root, [
    ...mobileFiles,
    ...coreFiles,
    ...iconFiles,
    ...fontFiles,
    ...APP_BUILD_SCRIPTS,
  ]);

  const envKeys = Object.keys(env)
    .filter((k) => /^(EXPO_PUBLIC_[A-Z0-9_]*|APP_VARIANT|DEV_UPDATES|NODE_ENV)$/.test(k))
    .sort();
  for (const key of envKeys) {
    hash.update(`env:${key}=${env[key] ?? ''}\0`);
  }

  return hash.digest('hex').slice(0, 32);
};

const git = (root, args) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

const showAt = (root, ref, file) => {
  try {
    return git(root, ['show', `${ref}:${file}`]);
  } catch {
    return null;
  }
};

const EXTRA_PATHS = {
  e2e: [
    'apps/mobile/e2e/',
    'scripts/qa/',
    'scripts/dev/sample/',
    'scripts/ci/find-artifact.sh',
    '.github/workflows/mobile-e2e.yml',
    '.github/actions/ios-sim-app/',
    '.node-version',
  ],
  screenshots: [
    'apps/mobile/e2e/screenshots.txt',
    'apps/mobile/e2e/subflows/',
    'scripts/qa/',
    'scripts/dev/sample/',
    '.github/workflows/mobile-screenshots.yml',
    '.github/actions/ios-sim-app/',
    '.node-version',
  ],
  preview: [
    'scripts/ci/mobile-preview.sh',
    'apps/updates/scripts/publish.sh',
    'apps/updates/scripts/publish.ts',
    '.github/workflows/mobile-preview.yml',
    '.node-version',
  ],
};

const matchesPrefixList = (file, list) =>
  list.some((prefix) => (prefix.endsWith('/') ? file.startsWith(prefix) : file === prefix));

export const isMobileBuildAffected = ({ root, base, head = 'HEAD', changed, mode = 'e2e' }) => {
  const dirs = relevantDirs(root, MOBILE_IMPORTER);
  const extras = EXTRA_PATHS[mode] ?? [];
  const lockfileHits = [];
  for (const file of changed) {
    if (matchesPrefixList(file, extras)) {
      return { affected: true, reason: `build/workflow file changed: ${file}` };
    }
    if (file === 'apps/mobile/e2e' || file.startsWith('apps/mobile/e2e/')) {
      continue;
    }
    if (dirs.some((dir) => file.startsWith(dir))) {
      if (isTestOrDocFile(file)) continue;
      return { affected: true, reason: `runtime source changed: ${file}` };
    }
    if (isLockfileCovered(file)) {
      lockfileHits.push(file);
    }
  }
  if (lockfileHits.length === 0) {
    return {
      affected: false,
      reason: `none of ${changed.length} changed files affect the iOS ${mode} build`,
    };
  }
  if (lockfileHits.some((file) => file.startsWith('patches/'))) {
    return { affected: true, reason: `patch file changed: ${lockfileHits.join(', ')}` };
  }
  const side = (ref) => ({
    lockfile: showAt(root, ref, 'pnpm-lock.yaml'),
    workspace: showAt(root, ref, 'pnpm-workspace.yaml'),
    manifest: showAt(root, ref, 'package.json'),
  });
  const importers = dirs.map((dir) => dir.replace(/\/$/, ''));
  return dependencyChangeAffects({ base: side(base), head: side(head), importers });
};

const runCli = () => {
  const args = process.argv.slice(2);
  const command = args[0];
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const flag = (name) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  if (command === 'native-key') {
    const key = computeNativeKey({
      root,
      profile: flag('--profile') ?? 'sim-release',
      xcodeVersion: flag('--xcode'),
    });
    process.stdout.write(`${key}\n`);
    return;
  }
  if (command === 'lock-key') {
    process.stdout.write(`${computeLockKey(root)}\n`);
    return;
  }
  if (command === 'app-key') {
    const key = computeAppKey({ root, xcodeVersion: flag('--xcode') });
    process.stdout.write(`${key}\n`);
    return;
  }
  if (command === 'affected') {
    const base = args[1];
    if (!base) {
      process.stderr.write(
        'Usage: node scripts/qa/ios-cache-keys.mjs affected <base-ref> [--mode e2e|screenshots|preview]\n',
      );
      process.exit(2);
    }
    const mode = flag('--mode') ?? 'e2e';
    const zeroSha = /^0+$/.test(base);
    if (zeroSha) {
      process.stderr.write(`ios-${mode}: base is empty, treating as affected\n`);
      process.stdout.write('true\n');
      return;
    }
    let changed;
    try {
      changed = git(root, ['diff', '--name-only', `${base}...HEAD`])
        .split('\n')
        .filter(Boolean);
    } catch {
      process.stderr.write(`ios-${mode}: could not diff against ${base}, treating as affected\n`);
      process.stdout.write('true\n');
      return;
    }
    const result = isMobileBuildAffected({ root, base, changed, mode });
    process.stderr.write(`ios-${mode}: ${result.reason}\n`);
    process.stdout.write(`${result.affected}\n`);
    return;
  }
  process.stderr.write(
    'Usage: node scripts/qa/ios-cache-keys.mjs <native-key|lock-key|app-key|affected>\n',
  );
  process.exit(2);
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) runCli();
