import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import {
  computeDeviceDepsKey,
  computeDeviceShellKey,
  normalizeAppConfigForDeviceShell,
} from './ios-device-cache-keys.mjs';

const write = (root, rel, content) => {
  const full = join(root, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
};

const makeFixtureRepo = ({
  version = '2.2.0',
  pluginExtra = '',
  expoImage = '58.0.19',
  zustand = '5.0.0',
  appSource = 'export const x = 1;',
  widgetSource = 'export const Widget = () => null;',
  iconBytes = 'png-v1',
  certBytes = 'cert-v1',
  patchBytes = 'diff-v1',
} = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'ios-device-keys-'));
  write(root, 'package.json', JSON.stringify({ name: 'root' }));
  write(root, 'pnpm-workspace.yaml', 'packages:\n  - apps/*\n  - packages/*\n');
  write(
    root,
    'apps/mobile/package.json',
    JSON.stringify({
      name: '@ut-dining/mobile',
      dependencies: {
        'expo-image': expoImage,
        zustand,
      },
    }),
  );
  write(
    root,
    'apps/mobile/app.config.js',
    `export default {\n  expo: {\n    name: 'UT Dining',\n    version: '${version}',\n    plugins: ['expo-router'${pluginExtra}],\n  },\n};\n`,
  );
  write(root, 'apps/mobile/app/index.tsx', appSource);
  write(root, 'apps/mobile/widgets/OpenNowWidget.tsx', widgetSource);
  write(root, 'apps/mobile/assets/icons/ios-light.png', iconBytes);
  write(root, 'apps/mobile/certs/dev/certificate.pem', certBytes);
  write(root, 'patches/react-native-screens.patch', patchBytes);

  write(
    root,
    `node_modules/.pnpm/expo-image@${expoImage}/node_modules/expo-image/expo-module.config.json`,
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
      expo-image:
        specifier: ${expoImage}
        version: ${expoImage}
      zustand:
        specifier: ${zustand}
        version: ${zustand}

snapshots:

  expo-image@${expoImage}: {}

  zustand@${zustand}: {}
`,
  );
  return root;
};

describe('normalizeAppConfigForDeviceShell', () => {
  it('normalizes version bumps while preserving other fields', () => {
    const a = normalizeAppConfigForDeviceShell(
      "export default {\n  expo: {\n    version: '2.2.0',\n    slug: 'ut-dining',\n  },\n};",
    );
    const b = normalizeAppConfigForDeviceShell(
      'export default {\n  expo: {\n    version: "2.2.1",\n    slug: \'ut-dining\',\n  },\n};',
    );
    assert.equal(a, b);
    assert.match(a, /slug: 'ut-dining'/);
  });
});

describe('computeDeviceShellKey', () => {
  it('stays stable across JS edits, pure-JS deps, and version bumps', () => {
    const base = makeFixtureRepo();
    const jsEdit = makeFixtureRepo({ appSource: 'export const x = 2;' });
    const pureJsDep = makeFixtureRepo({ zustand: '5.1.0' });
    const versionBump = makeFixtureRepo({ version: '2.2.1' });
    try {
      const k0 = computeDeviceShellKey({
        root: base,
        profile: 'preview',
        env: {},
        xcodeVersion: 'Xcode 26.6',
      });
      assert.equal(
        computeDeviceShellKey({
          root: jsEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        k0,
      );
      assert.equal(
        computeDeviceShellKey({
          root: pureJsDep,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        k0,
      );
      assert.equal(
        computeDeviceShellKey({
          root: versionBump,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        k0,
      );
      assert.equal(
        computeDeviceShellKey({
          root: base,
          profile: 'preview',
          env: { HOG_PERSONAL_API_KEY: 'phx_test' },
          xcodeVersion: 'Xcode 26.6',
        }),
        k0,
      );
    } finally {
      for (const dir of [base, jsEdit, pureJsDep, versionBump]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('invalidates on widget, icon, cert, plugin, native dep, profile or PostHog prod toggle changes', () => {
    const base = makeFixtureRepo();
    const widgetEdit = makeFixtureRepo({ widgetSource: 'export const Widget = () => 1;' });
    const iconEdit = makeFixtureRepo({ iconBytes: 'png-v2' });
    const certEdit = makeFixtureRepo({ certBytes: 'cert-v2' });
    const pluginEdit = makeFixtureRepo({ pluginExtra: ", 'expo-camera'" });
    const nativeDep = makeFixtureRepo({ expoImage: '58.0.20' });
    try {
      const kPreview = computeDeviceShellKey({
        root: base,
        profile: 'preview',
        env: {},
        xcodeVersion: 'Xcode 26.6',
      });
      assert.notEqual(
        computeDeviceShellKey({
          root: widgetEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        kPreview,
      );
      assert.notEqual(
        computeDeviceShellKey({
          root: iconEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        kPreview,
      );
      assert.notEqual(
        computeDeviceShellKey({
          root: certEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        kPreview,
      );
      assert.notEqual(
        computeDeviceShellKey({
          root: pluginEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        kPreview,
      );
      assert.notEqual(
        computeDeviceShellKey({
          root: nativeDep,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        kPreview,
      );

      const kProdNoHog = computeDeviceShellKey({
        root: base,
        profile: 'production',
        env: {},
        xcodeVersion: 'Xcode 26.6',
      });
      const kProdHog = computeDeviceShellKey({
        root: base,
        profile: 'production',
        env: { HOG_PERSONAL_API_KEY: 'phx_test' },
        xcodeVersion: 'Xcode 26.6',
      });
      assert.notEqual(kProdNoHog, kPreview);
      assert.notEqual(kProdHog, kProdNoHog);
    } finally {
      for (const dir of [base, widgetEdit, iconEdit, certEdit, pluginEdit, nativeDep]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});

describe('computeDeviceDepsKey', () => {
  it('stays stable across widget/config/icon changes so DerivedData and ccache still hit', () => {
    const base = makeFixtureRepo();
    const widgetEdit = makeFixtureRepo({ widgetSource: 'export const Widget = () => 1;' });
    const iconEdit = makeFixtureRepo({ iconBytes: 'png-v2' });
    const pluginEdit = makeFixtureRepo({ pluginExtra: ", 'expo-camera'" });
    const nativeDep = makeFixtureRepo({ expoImage: '58.0.20' });
    const patchEdit = makeFixtureRepo({ patchBytes: 'diff-v2' });
    try {
      const d0 = computeDeviceDepsKey({
        root: base,
        profile: 'preview',
        env: {},
        xcodeVersion: 'Xcode 26.6',
      });
      assert.equal(
        computeDeviceDepsKey({
          root: widgetEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        d0,
      );
      assert.equal(
        computeDeviceDepsKey({
          root: iconEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        d0,
      );
      assert.equal(
        computeDeviceDepsKey({
          root: pluginEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        d0,
      );
      assert.notEqual(
        computeDeviceDepsKey({
          root: nativeDep,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        d0,
      );
      assert.notEqual(
        computeDeviceDepsKey({
          root: patchEdit,
          profile: 'preview',
          env: {},
          xcodeVersion: 'Xcode 26.6',
        }),
        d0,
      );
    } finally {
      for (const dir of [base, widgetEdit, iconEdit, pluginEdit, nativeDep, patchEdit]) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});
