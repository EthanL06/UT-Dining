import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const IOS_SH = join(ROOT, 'scripts/dev/ios.sh');
const SIM_UDID = '11111111-2222-3333-4444-555555555555';

const writeStub = (dir, name, body) => {
  const file = join(dir, name);
  writeFileSync(file, `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`);
  chmodSync(file, 0o755);
};

const makeAppBundle = (appDir, { key, devClient = true } = {}) => {
  mkdirSync(appDir, { recursive: true });
  writeFileSync(
    join(appDir, 'Info.plist'),
    '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.ethanl06.ut-dining.dev</string></dict></plist>',
  );
  if (devClient) {
    mkdirSync(join(appDir, 'EXDevLauncher.bundle'), { recursive: true });
  }
  if (key) {
    writeFileSync(join(appDir, 'UTDiningNativeKey'), `${key}\n`);
  }
};

const setupHarness = () => {
  const work = mkdtempSync(join(tmpdir(), 'ios-dev-test-'));
  const bin = join(work, 'bin');
  const devices = join(work, 'devices');
  const cache = join(work, 'cache');
  const log = join(work, 'calls.log');
  mkdirSync(bin, { recursive: true });
  mkdirSync(devices, { recursive: true });
  mkdirSync(cache, { recursive: true });
  writeFileSync(log, '');

  writeStub(
    bin,
    'xcrun',
    `echo "xcrun $*" >> "${log}"
if [[ "\${1:-}" == simctl && "\${2:-}" == list ]]; then
  echo "    iPhone 17 (${SIM_UDID}) (Booted)"
  exit 0
fi
if [[ "\${1:-}" == simctl && "\${2:-}" == install ]]; then
  dst="${devices}/${SIM_UDID}/data/Containers/Bundle/Application/APP1/UTDiningDev.app"
  rm -rf "$dst"
  mkdir -p "$(dirname "$dst")"
  cp -R "$4" "$dst"
  exit 0
fi
exit 0`,
  );

  writeStub(
    bin,
    'pnpm',
    `echo "pnpm $*" >> "${log}"
dst="${devices}/${SIM_UDID}/data/Containers/Bundle/Application/APP1/UTDiningDev.app"
mkdir -p "$dst/EXDevLauncher.bundle"
printf '%s' '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.ethanl06.ut-dining.dev</string></dict></plist>' > "$dst/Info.plist"
exit 0`,
  );

  writeStub(bin, 'uname', 'echo Darwin');

  writeStub(
    bin,
    'plutil',
    `sed -n 's:.*<key>CFBundleIdentifier</key><string>\\([^<]*\\)</string>.*:\\1:p' "\${4:-}"`,
  );

  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH ?? ''}`,
    SIM_DEVICES_ROOT: devices,
    IOS_DEV_SHELL_DIR: cache,
    NO_COLOR: '1',
  };

  return { work, devices, cache, log, env };
};

describe('scripts/dev/ios.sh', () => {
  it('skips xcodebuild when simulator already has a matching dev build', () => {
    const h = setupHarness();
    try {
      const key = execFileSync(IOS_SH, ['--key'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      }).trim();
      const installed = join(
        h.devices,
        SIM_UDID,
        'data/Containers/Bundle/Application/APP1/UTDiningDev.app',
      );
      makeAppBundle(installed, { key });

      const out = execFileSync(IOS_SH, ['--device', SIM_UDID, '--no-bundler'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      });
      const calls = readFileSync(h.log, 'utf8');
      assert.match(out, /reusing installed dev build/);
      assert.doesNotMatch(calls, /^pnpm /m);
      assert.doesNotMatch(calls, /simctl install/);
      assert.match(calls, new RegExp(`xcrun simctl launch ${SIM_UDID} com.ethanl06.ut-dining.dev`));
    } finally {
      rmSync(h.work, { recursive: true, force: true });
    }
  });

  it('installs from shared cross-worktree cache without running xcodebuild', () => {
    const h = setupHarness();
    try {
      const key = execFileSync(IOS_SH, ['--key'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      }).trim();
      makeAppBundle(join(h.cache, key, 'UTDiningDev.app'), { key });

      const out = execFileSync(IOS_SH, ['--device', SIM_UDID, '--no-bundler'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      });
      const calls = readFileSync(h.log, 'utf8');
      assert.match(out, /installing cached dev build/);
      assert.doesNotMatch(calls, /^pnpm /m);
      assert.match(calls, new RegExp(`xcrun simctl install ${SIM_UDID}`));
      assert.match(calls, new RegExp(`xcrun simctl launch ${SIM_UDID} com.ethanl06.ut-dining.dev`));
    } finally {
      rmSync(h.work, { recursive: true, force: true });
    }
  });

  it('builds, stamps and caches on cache miss or --force', () => {
    const h = setupHarness();
    try {
      const key = execFileSync(IOS_SH, ['--key'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      }).trim();
      execFileSync(IOS_SH, ['--device', SIM_UDID, '--no-bundler'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      });
      const calls = readFileSync(h.log, 'utf8');
      assert.match(calls, /pnpm --filter @ut-dining\/mobile exec expo run:ios/);
      const cachedKeyFile = join(h.cache, key, 'UTDiningDev.app', 'UTDiningNativeKey');
      assert.ok(existsSync(cachedKeyFile));
      assert.equal(readFileSync(cachedKeyFile, 'utf8').trim(), key);

      writeFileSync(h.log, '');
      execFileSync(IOS_SH, ['--device', SIM_UDID, '--no-bundler', '--force'], {
        cwd: ROOT,
        env: h.env,
        encoding: 'utf8',
      });
      assert.match(readFileSync(h.log, 'utf8'), /expo run:ios/);
    } finally {
      rmSync(h.work, { recursive: true, force: true });
    }
  });
});
