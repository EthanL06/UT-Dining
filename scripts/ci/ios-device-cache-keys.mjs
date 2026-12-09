import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  collectNativePackages,
  hashFilesList,
  readXcodeVersion,
  walkFiles,
} from '../qa/ios-cache-keys.mjs';

const DEVICE_KEY_VERSION = 'v1';

export const normalizeAppConfigForDeviceShell = (source) =>
  source.replace(/^(\s*version\s*:\s*)(['"])[^'"]*\2/m, "$1'__VERSION__'");

const shortHash = (value, length = 8) =>
  createHash('sha256').update(value).digest('hex').slice(0, length);

export const computeDeviceDepsKey = ({
  root,
  profile = 'preview',
  env = process.env,
  xcodeVersion,
}) => {
  const xcode = readXcodeVersion(xcodeVersion);
  const xcodeHash = shortHash(xcode, 8);
  const hash = createHash('sha256');
  hash.update(`device-deps:${DEVICE_KEY_VERSION}\0`);
  hash.update(`profile:${profile}\0`);
  hash.update(`precompiled:${env.EXPO_USE_PRECOMPILED_MODULES ?? '1'}\0`);
  hash.update(`flavor:${env.EXPO_PRECOMPILED_FLAVOR ?? 'release'}\0`);
  hashFilesList(hash, root, walkFiles(root, 'patches'));
  for (const entry of collectNativePackages(root)) {
    hash.update(`nativePkg:${entry}\0`);
  }
  return `${DEVICE_KEY_VERSION}-${xcodeHash}-${hash.digest('hex').slice(0, 16)}`;
};

export const computeDeviceShellKey = ({
  root,
  profile = 'preview',
  env = process.env,
  xcodeVersion,
}) => {
  const xcode = readXcodeVersion(xcodeVersion);
  const xcodeHash = shortHash(xcode, 8);
  const hash = createHash('sha256');
  hash.update(`device-shell:${DEVICE_KEY_VERSION}\0`);
  hash.update(`profile:${profile}\0`);
  hash.update(`precompiled:${env.EXPO_USE_PRECOMPILED_MODULES ?? '1'}\0`);
  hash.update(`flavor:${env.EXPO_PRECOMPILED_FLAVOR ?? 'release'}\0`);
  hash.update(`posthogDsyms:${profile === 'production' && Boolean(env.HOG_PERSONAL_API_KEY)}\0`);

  const appConfigPath = join(root, 'apps/mobile/app.config.js');
  if (existsSync(appConfigPath)) {
    const normalized = normalizeAppConfigForDeviceShell(readFileSync(appConfigPath, 'utf8'));
    hash.update('file:apps/mobile/app.config.js\0');
    hash.update(normalized);
    hash.update('\0');
  }

  const files = [
    ...walkFiles(root, 'apps/mobile/assets/icons'),
    ...walkFiles(root, 'apps/mobile/certs'),
    ...walkFiles(root, 'apps/mobile/widgets'),
    ...walkFiles(root, 'patches'),
  ];
  hashFilesList(hash, root, files);

  for (const entry of collectNativePackages(root)) {
    hash.update(`nativePkg:${entry}\0`);
  }

  return `${DEVICE_KEY_VERSION}-${xcodeHash}-${hash.digest('hex').slice(0, 16)}`;
};

const runCli = () => {
  const args = process.argv.slice(2);
  const command = args[0];
  const flag = (name) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  const profile = flag('--profile') ?? 'preview';
  const xcodeVersion = flag('--xcode');

  if (command === 'shell-key') {
    process.stdout.write(`${computeDeviceShellKey({ root, profile, xcodeVersion })}\n`);
    return;
  }
  if (command === 'deps-key') {
    process.stdout.write(`${computeDeviceDepsKey({ root, profile, xcodeVersion })}\n`);
    return;
  }
  process.stderr.write(
    'Usage: node scripts/ci/ios-device-cache-keys.mjs <shell-key|deps-key> [--profile preview|production] [--xcode <ver>]\n',
  );
  process.exit(2);
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) runCli();
