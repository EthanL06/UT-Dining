import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const LOCKFILE = 'pnpm-lock.yaml';
const WORKSPACE = 'pnpm-workspace.yaml';
const ROOT_MANIFEST = 'package.json';
const ROOT_FILES = [
  ROOT_MANIFEST,
  LOCKFILE,
  WORKSPACE,
  'turbo.json',
  '.node-version',
  '.npmrc',
  'scripts/vercel-ignore.mjs',
  'scripts/ci/deps-scope.mjs',
];
const ROOT_DIRS = ['patches/'];
const DEPENDENCY_GROUPS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const MANIFEST_DEPENDENCY_FIELDS = [...DEPENDENCY_GROUPS, 'peerDependencies'];
const WORKSPACE_DEPENDENCY_SECTIONS = [
  'overrides',
  'catalog',
  'catalogs',
  'auditConfig',
  'patchedDependencies',
];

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

const unquote = (text) => {
  const value = text.trim();
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1);
  }
  return value;
};

const indentOf = (line) => line.length - line.trimStart().length;

const splitKey = (body) => {
  const trimmed = body.trim();
  const quoted = /^('(?:[^']|'')*'|"[^"]*")\s*:(.*)$/.exec(trimmed);
  if (quoted) return [unquote(quoted[1]), quoted[2].trim()];
  const index = trimmed.indexOf(':');
  if (index === -1) return [trimmed, ''];
  return [trimmed.slice(0, index), trimmed.slice(index + 1).trim()];
};

export const parseLockfile = (text) => {
  const importers = new Map();
  const snapshots = new Map();
  let section = '';
  let importer = null;
  let snapshot = null;
  let group = '';
  let dependency = '';
  for (const raw of text.split('\n')) {
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) continue;
    const indent = indentOf(raw);
    const [key, value] = splitKey(raw);
    if (indent === 0) {
      section = key;
      continue;
    }
    if (section === 'importers') {
      if (indent === 2) {
        importer = new Map();
        importers.set(key, importer);
      } else if (indent === 4) {
        group = DEPENDENCY_GROUPS.includes(key) ? key : '';
      } else if (indent === 6 && group && importer) {
        dependency = key;
      } else if (indent === 8 && group && importer && key === 'version') {
        importer.set(dependency, unquote(value));
      }
    } else if (section === 'snapshots') {
      if (indent === 2) {
        snapshot = new Map();
        snapshots.set(key, snapshot);
      } else if (indent === 4) {
        group = DEPENDENCY_GROUPS.includes(key) ? key : '';
      } else if (indent === 6 && group && snapshot) {
        snapshot.set(key, unquote(value));
      }
    }
  }
  return { importers, snapshots };
};

const snapshotKey = (name, version) => (/^\d/.test(version) ? `${name}@${version}` : version);

export const importerClosure = (lock, importerPath) => {
  const seen = new Set();
  const importerQueue = [importerPath];
  const visitedImporters = new Set();
  const packageQueue = [];
  while (importerQueue.length > 0 || packageQueue.length > 0) {
    if (importerQueue.length > 0) {
      const path = importerQueue.shift() ?? '';
      if (visitedImporters.has(path)) continue;
      visitedImporters.add(path);
      seen.add(`importer:${path}`);
      for (const [name, version] of lock.importers.get(path) ?? []) {
        seen.add(`${path}>${name}@${version}`);
        if (version.startsWith('link:')) {
          importerQueue.push(posix.normalize(posix.join(path, version.slice('link:'.length))));
        } else {
          packageQueue.push(snapshotKey(name, version));
        }
      }
      continue;
    }
    const key = packageQueue.shift() ?? '';
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [name, version] of lock.snapshots.get(key) ?? []) {
      if (!version.startsWith('link:')) packageQueue.push(snapshotKey(name, version));
    }
  }
  return seen;
};

const sameSet = (a, b) => a.size === b.size && [...a].every((item) => b.has(item));

export const withoutSections = (text, sections) => {
  const kept = [];
  let skipping = false;
  for (const line of text.split('\n')) {
    if (line.trim() !== '' && indentOf(line) === 0 && !line.startsWith('#')) {
      skipping = sections.includes(splitKey(line)[0]);
    }
    if (!skipping) kept.push(line);
  }
  return kept.join('\n').trim();
};

export const withoutDependencyFields = (text) => {
  const manifest = JSON.parse(text);
  for (const field of MANIFEST_DEPENDENCY_FIELDS) delete manifest[field];
  return JSON.stringify(manifest);
};

const workspaceDirs = (root) => {
  const dirs = new Map();
  for (const group of ['apps', 'packages']) {
    const groupDir = join(root, group);
    if (!existsSync(groupDir)) continue;
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const manifest = join(groupDir, entry.name, 'package.json');
      if (!existsSync(manifest)) continue;
      const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
      dirs.set(pkg.name, { dir: `${group}/${entry.name}/`, pkg });
    }
  }
  return dirs;
};

export const relevantDirs = (root, appDir) => {
  const workspaces = workspaceDirs(root);
  const appPkg = JSON.parse(readFileSync(join(root, appDir, 'package.json'), 'utf8'));
  const seen = new Set([`${appDir.replace(/\/?$/, '/')}`]);
  const queue = [appPkg];
  while (queue.length > 0) {
    const pkg = queue.shift();
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
    for (const [name, version] of Object.entries(deps)) {
      if (!String(version).startsWith('workspace:')) continue;
      const workspace = workspaces.get(name);
      if (!workspace || seen.has(workspace.dir)) continue;
      seen.add(workspace.dir);
      queue.push(workspace.pkg);
    }
  }
  return [...seen].sort();
};

export const isRelevant = (file, dirs) =>
  ROOT_FILES.includes(file) ||
  ROOT_DIRS.some((dir) => file.startsWith(dir)) ||
  dirs.some((dir) => file.startsWith(dir));

export const dependencyChangeAffects = ({ base, head, importers }) => {
  if (base.manifest !== null && head.manifest !== null) {
    if (withoutDependencyFields(base.manifest) !== withoutDependencyFields(head.manifest)) {
      return { affected: true, reason: 'package.json changed outside its dependencies' };
    }
  } else if (base.manifest !== head.manifest) {
    return { affected: true, reason: 'package.json was added or removed' };
  }
  if (base.workspace === null || head.workspace === null) {
    return { affected: true, reason: `${WORKSPACE} is missing on one side` };
  }
  if (
    withoutSections(base.workspace, WORKSPACE_DEPENDENCY_SECTIONS) !==
    withoutSections(head.workspace, WORKSPACE_DEPENDENCY_SECTIONS)
  ) {
    return { affected: true, reason: `${WORKSPACE} changed outside its dependency settings` };
  }
  if (base.lockfile === null || head.lockfile === null) {
    return { affected: true, reason: `${LOCKFILE} is missing on one side` };
  }
  const baseLock = parseLockfile(base.lockfile);
  const headLock = parseLockfile(head.lockfile);
  for (const importer of importers) {
    if (!headLock.importers.has(importer)) continue;
    if (!sameSet(importerClosure(baseLock, importer), importerClosure(headLock, importer))) {
      return { affected: true, reason: `the installed packages of ${importer} changed` };
    }
  }
  return {
    affected: false,
    reason: 'the dependency update does not change what this app installs',
  };
};

const LOCKFILE_COVERED = [LOCKFILE, WORKSPACE, ROOT_MANIFEST];

export const isLockfileCovered = (file) =>
  LOCKFILE_COVERED.includes(file) || ROOT_DIRS.some((dir) => file.startsWith(dir));

export const appScope = ({ root, base, appDir, changed }) => {
  const dirs = relevantDirs(root, appDir);
  const hits = changed.filter((file) => isRelevant(file, dirs));
  if (hits.length === 0) {
    return { affected: false, reason: `none of ${changed.length} changed files affect ${appDir}` };
  }
  const direct = hits.find((file) => !isLockfileCovered(file));
  if (direct) {
    return {
      affected: true,
      reason: `${hits.length} changed files affect ${appDir}, for example ${direct}`,
    };
  }
  const side = (ref) => ({
    lockfile: showAt(root, ref, LOCKFILE),
    workspace: showAt(root, ref, WORKSPACE),
    manifest: showAt(root, ref, ROOT_MANIFEST),
  });
  const importers = dirs.map((dir) => dir.replace(/\/$/, ''));
  return dependencyChangeAffects({ base: side(base), head: side('HEAD'), importers });
};

const isMain = process.argv[1] && import.meta.filename === process.argv[1];
if (isMain) {
  const [base, appDir] = process.argv.slice(2);
  if (!base || !appDir) {
    process.stderr.write('Usage: node scripts/ci/deps-scope.mjs <base-sha> <app-dir>\n');
    process.exit(2);
  }
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const changed = git(root, ['diff', '--name-only', base, 'HEAD']).split('\n').filter(Boolean);
  const result = appScope({ root, base, appDir, changed });
  process.stderr.write(`${appDir}: ${result.reason}\n`);
  process.stdout.write(`${result.affected}\n`);
}
