import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import {
  computeAppKey,
  computeLockKey,
  computeNativeKey,
  isMobileBuildAffected,
} from './ios-cache-keys.mjs';

const write = (root, rel, content) => {
  const full = join(root, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
};

const makeFixtureRepo = ({
  websiteNext = '16.0.0',
  zustand = '5.0.0',
  expoImage = '58.0.19',
  appConfig = 'export default { expo: { name: "UT Dining" } };',
  appSource = 'export const x = 1;',
  iconBytes = 'png-v1',
  patchBytes = 'diff-v1',
  testBytes = 'test-v1',
} = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'ios-keys-'));
  write(root, 'package.json', JSON.stringify({ name: 'root' }));
  write(root, 'pnpm-workspace.yaml', 'packages:\n  - apps/*\n  - packages/*\n');
  write(
    root,
    'apps/mobile/package.json',
    JSON.stringify({
      name: '@ut-dining/mobile',
      dependencies: {
        '@ut-dining/core': 'workspace:*',
        '@ut-dining/fonts': 'workspace:*',
        'expo-image': expoImage,
        zustand,
      },
    }),
  );
  write(root, 'packages/core/package.json', JSON.stringify({ name: '@ut-dining/core' }));
  write(root, 'packages/fonts/package.json', JSON.stringify({ name: '@ut-dining/fonts' }));
  write(root, 'apps/mobile/app.config.js', appConfig);
  write(root, 'apps/mobile/app/index.tsx', appSource);
  write(root, 'apps/mobile/utils/foo.test.ts', testBytes);
  write(root, 'apps/mobile/README.md', 'docs');
  write(root, 'apps/mobile/e2e/flows/home.yaml', 'appId: test');
  write(root, 'apps/mobile/assets/icons/ios-light.png', iconBytes);
  write(root, 'packages/core/src/hours.ts', 'export const open = true;');
  write(root, 'packages/core/src/hours.test.ts', testBytes);
  write(root, 'packages/fonts/RobotoFlex.ttf', 'font-v1');
  write(root, 'patches/react-native-screens.patch', patchBytes);

  write(
    root,
    'node_modules/.pnpm/expo-image@58.0.19/node_modules/expo-image/expo-module.config.json',
    '{}',
  );
  write(
    root,
    'node_modules/.pnpm/expo-image@58.0.20/node_modules/expo-image/expo-module.config.json',
    '{}',
  );
  write(
    root,
    `node_modules/.pnpm/zustand@${zustand}/node_modules/zustand/package.json`,
    JSON.stringify({ name: 'zustand', version: zustand }),
  );
  write(root, 'apps/mobile/node_modules/expo-image/expo-module.config.json', '{}');
  write(
    root,
    'apps/mobile/node_modules/zustand/package.json',
    JSON.stringify({ name: 'zustand', version: zustand }),
  );

  write(
    root,
    'pnpm-lock.yaml',
    `lockfileVersion: '9.0'

importers:

  apps/mobile:
    dependencies:
      '@ut-dining/core':
        specifier: workspace:*
        version: link:../../packages/core
      '@ut-dining/fonts':
        specifier: workspace:*
        version: link:../../packages/fonts
      expo-image:
        specifier: ${expoImage}
        version: ${expoImage}
      zustand:
        specifier: ${zustand}
        version: ${zustand}

  apps/website:
    dependencies:
      next:
        specifier: ${websiteNext}
        version: ${websiteNext}

snapshots:

  expo-image@${expoImage}: {}

  next@${websiteNext}: {}

  zustand@${zustand}: {}
`,
  );

  return root;
};

describe('computeNativeKey', () => {
  it('stays stable for non-mobile deps, pure-JS deps, app JS and tests', () => {
    const base = makeFixtureRepo();
    const otherAppDep = makeFixtureRepo({ websiteNext: '16.9.0' });
    const pureJsDep = makeFixtureRepo({ zustand: '5.1.0' });
    const appJsEdit = makeFixtureRepo({ appSource: 'export const x = 2;', testBytes: 'test-v2' });
    try {
      const k0 = computeNativeKey({ root: base, env: {}, xcodeVersion: 'Xcode 26.0' });
      assert.equal(
        computeNativeKey({ root: otherAppDep, env: {}, xcodeVersion: 'Xcode 26.0' }),
        k0,
      );
      assert.equal(computeNativeKey({ root: pureJsDep, env: {}, xcodeVersion: 'Xcode 26.0' }), k0);
      assert.equal(computeNativeKey({ root: appJsEdit, env: {}, xcodeVersion: 'Xcode 26.0' }), k0);
    } finally {
      for (const dir of [base, otherAppDep, pureJsDep, appJsEdit]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('invalidates on native dep, app.config.js, icon, patch, variant or Xcode changes', () => {
    const base = makeFixtureRepo();
    const nativeBump = makeFixtureRepo({ expoImage: '58.0.20' });
    const configEdit = makeFixtureRepo({ appConfig: 'export default { expo: { name: "New" } };' });
    const iconEdit = makeFixtureRepo({ iconBytes: 'png-v2' });
    const patchEdit = makeFixtureRepo({ patchBytes: 'diff-v2' });
    try {
      const k0 = computeNativeKey({ root: base, env: {}, xcodeVersion: 'Xcode 26.0' });
      assert.notEqual(
        computeNativeKey({ root: nativeBump, env: {}, xcodeVersion: 'Xcode 26.0' }),
        k0,
      );
      assert.notEqual(
        computeNativeKey({ root: configEdit, env: {}, xcodeVersion: 'Xcode 26.0' }),
        k0,
      );
      assert.notEqual(
        computeNativeKey({ root: iconEdit, env: {}, xcodeVersion: 'Xcode 26.0' }),
        k0,
      );
      assert.notEqual(
        computeNativeKey({ root: patchEdit, env: {}, xcodeVersion: 'Xcode 26.0' }),
        k0,
      );
      assert.notEqual(computeNativeKey({ root: base, env: {}, xcodeVersion: 'Xcode 26.1' }), k0);
      assert.notEqual(
        computeNativeKey({
          root: base,
          env: { DEV_UPDATES: '1' },
          xcodeVersion: 'Xcode 26.0',
        }),
        k0,
      );
    } finally {
      for (const dir of [base, nativeBump, configEdit, iconEdit, patchEdit]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});

describe('computeAppKey and computeLockKey', () => {
  it('ignores non-mobile deps, tests, docs and e2e flows', () => {
    const base = makeFixtureRepo();
    const otherAppDep = makeFixtureRepo({ websiteNext: '16.9.0' });
    const testEdit = makeFixtureRepo({ testBytes: 'test-v99' });
    write(testEdit, 'apps/mobile/README.md', 'updated docs');
    write(testEdit, 'apps/mobile/e2e/flows/home.yaml', 'appId: changed');
    try {
      assert.equal(computeLockKey(otherAppDep), computeLockKey(base));
      const a0 = computeAppKey({ root: base, env: {}, xcodeVersion: 'Xcode 26.0' });
      assert.equal(computeAppKey({ root: otherAppDep, env: {}, xcodeVersion: 'Xcode 26.0' }), a0);
      assert.equal(computeAppKey({ root: testEdit, env: {}, xcodeVersion: 'Xcode 26.0' }), a0);
    } finally {
      for (const dir of [base, otherAppDep, testEdit]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('invalidates on mobile JS, fonts or EXPO_PUBLIC env changes', () => {
    const base = makeFixtureRepo();
    const jsEdit = makeFixtureRepo({ appSource: 'export const x = 2;' });
    const fontEdit = makeFixtureRepo();
    write(fontEdit, 'packages/fonts/RobotoFlex.ttf', 'font-v2');
    try {
      const a0 = computeAppKey({
        root: base,
        env: { EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54331' },
        xcodeVersion: 'Xcode 26.0',
      });
      assert.notEqual(
        computeAppKey({
          root: jsEdit,
          env: { EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54331' },
          xcodeVersion: 'Xcode 26.0',
        }),
        a0,
      );
      assert.notEqual(
        computeAppKey({
          root: fontEdit,
          env: { EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54331' },
          xcodeVersion: 'Xcode 26.0',
        }),
        a0,
      );
      assert.notEqual(
        computeAppKey({
          root: base,
          env: { EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54339' },
          xcodeVersion: 'Xcode 26.0',
        }),
        a0,
      );
    } finally {
      for (const dir of [base, jsEdit, fontEdit]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});

describe('isMobileBuildAffected', () => {
  it('skips test-only, doc-only and unrelated workspace changes', () => {
    const repo = makeFixtureRepo();
    try {
      const testOnly = isMobileBuildAffected({
        root: repo,
        base: 'HEAD',
        changed: [
          'apps/mobile/utils/foo.test.ts',
          'packages/core/src/hours.test.ts',
          'apps/mobile/AGENTS.md',
        ],
        mode: 'e2e',
      });
      assert.equal(testOnly.affected, false);

      const e2eInPreview = isMobileBuildAffected({
        root: repo,
        base: 'HEAD',
        changed: ['apps/mobile/e2e/flows/map.yaml'],
        mode: 'preview',
      });
      assert.equal(e2eInPreview.affected, false);

      const e2eInE2e = isMobileBuildAffected({
        root: repo,
        base: 'HEAD',
        changed: ['apps/mobile/e2e/flows/map.yaml'],
        mode: 'e2e',
      });
      assert.equal(e2eInE2e.affected, true);

      const runtimeEdit = isMobileBuildAffected({
        root: repo,
        base: 'HEAD',
        changed: ['apps/mobile/app/index.tsx'],
        mode: 'preview',
      });
      assert.equal(runtimeEdit.affected, true);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});
