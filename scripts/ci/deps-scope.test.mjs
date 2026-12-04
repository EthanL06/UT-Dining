import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  dependencyChangeAffects,
  importerClosure,
  isLockfileCovered,
  parseLockfile,
  withoutDependencyFields,
  withoutSections,
} from './deps-scope.mjs';

const lockfile = ({
  sucraseGlob = '10.5.0',
  websiteNext = '16.4.6',
} = {}) => `lockfileVersion: '9.0'

overrides:
  glob@>=10.2.0 <10.5.0: ^${sucraseGlob}

importers:

  .:
    devDependencies:
      knip:
        specifier: ^5.88.1
        version: 5.88.1

  apps/mobile:
    dependencies:
      '@ut-dining/core':
        specifier: workspace:*
        version: link:../../packages/core
      sucrase:
        specifier: ^3.35.0
        version: 3.35.0

  apps/website:
    dependencies:
      '@ut-dining/core':
        specifier: workspace:*
        version: link:../../packages/core
      next:
        specifier: ^16.0.0
        version: ${websiteNext}(react@19.3.1)
      tsgo:
        specifier: npm:typescript@^7.0.2
        version: typescript@7.0.2

  packages/core:
    devDependencies:
      vitest:
        specifier: ^4.0.0
        version: 4.0.0

packages:

  glob@${sucraseGlob}:
    resolution: {integrity: sha512-x}

snapshots:

  glob@${sucraseGlob}: {}

  knip@5.88.1: {}

  next@${websiteNext}(react@19.3.1):
    dependencies:
      react: 19.3.1

  react@19.3.1: {}

  sucrase@3.35.0:
    dependencies:
      glob: ${sucraseGlob}
    transitivePeerDependencies:
      - supports-color

  typescript@7.0.2: {}

  vitest@4.0.0: {}
`;

const workspace = (globTarget = '10.5.0') => `packages:
  - apps/*
  - packages/*

overrides:
  'glob@>=10.2.0 <10.5.0': ^${globTarget}

auditConfig:
  ignoreGhsas:
    - GHSA-mrhx-c7xc-m3w5
`;

const manifest = (knip = '^5.88.1') =>
  JSON.stringify({
    name: 'root',
    scripts: { build: 'turbo run build' },
    devDependencies: { knip },
  });

const side = ({ lock = lockfile(), ws = workspace(), pkg = manifest() } = {}) => ({
  lockfile: lock,
  workspace: ws,
  manifest: pkg,
});

describe('parseLockfile', () => {
  it('reads importers and snapshot dependencies', () => {
    const lock = parseLockfile(lockfile());
    assert.equal(lock.importers.get('apps/mobile')?.get('sucrase'), '3.35.0');
    assert.equal(lock.importers.get('apps/website')?.get('next'), '16.4.6(react@19.3.1)');
    assert.equal(lock.snapshots.get('sucrase@3.35.0')?.get('glob'), '10.5.0');
    assert.equal(lock.snapshots.get('sucrase@3.35.0')?.size, 1);
  });
});

describe('importerClosure', () => {
  it('follows workspace links, aliases and transitive dependencies', () => {
    const closure = importerClosure(parseLockfile(lockfile()), 'apps/website');
    assert.ok(closure.has('importer:packages/core'));
    assert.ok(closure.has('vitest@4.0.0'));
    assert.ok(closure.has('react@19.3.1'));
    assert.ok(closure.has('typescript@7.0.2'));
    assert.ok(!closure.has('sucrase@3.35.0'));
    assert.ok(!closure.has('knip@5.88.1'));
  });
});

describe('dependencyChangeAffects', () => {
  const head = side({ lock: lockfile({ sucraseGlob: '15.0.0' }), ws: workspace('15.0.0') });

  it('skips an app whose installed packages did not change', () => {
    const result = dependencyChangeAffects({ base: side(), head, importers: ['apps/website'] });
    assert.equal(result.affected, false);
  });

  it('builds an app whose installed packages changed', () => {
    const result = dependencyChangeAffects({ base: side(), head, importers: ['apps/mobile'] });
    assert.equal(result.affected, true);
  });

  it('builds when a workspace package the app uses changed its dependencies', () => {
    const bumped = side({
      lock: lockfile()
        .replaceAll('vitest@4.0.0', 'vitest@4.1.0')
        .replace('version: 4.0.0', 'version: 4.1.0'),
    });
    const result = dependencyChangeAffects({
      base: side(),
      head: bumped,
      importers: ['apps/website'],
    });
    assert.equal(result.affected, true);
  });

  it('ignores root dev dependency bumps but not script changes', () => {
    const knip = side({ pkg: manifest('^5.90.0') });
    assert.equal(
      dependencyChangeAffects({ base: side(), head: knip, importers: ['apps/website'] }).affected,
      false,
    );
    const scripts = side({ pkg: manifest().replace('turbo run build', 'turbo run build --force') });
    assert.equal(
      dependencyChangeAffects({ base: side(), head: scripts, importers: ['apps/website'] })
        .affected,
      true,
    );
  });

  it('builds when pnpm-workspace.yaml changed outside its dependency settings', () => {
    const packages = side({
      ws: workspace().replace('  - packages/*', '  - packages/*\n  - tools/*'),
    });
    const result = dependencyChangeAffects({
      base: side(),
      head: packages,
      importers: ['apps/website'],
    });
    assert.equal(result.affected, true);
  });

  it('builds when a lockfile is missing', () => {
    const result = dependencyChangeAffects({
      base: { ...side(), lockfile: null },
      head: side(),
      importers: ['apps/website'],
    });
    assert.equal(result.affected, true);
  });
});

describe('helpers', () => {
  it('drops whole top-level sections', () => {
    assert.equal(
      withoutSections(workspace('9.9.9'), ['overrides', 'auditConfig']),
      withoutSections(workspace(), ['overrides', 'auditConfig']),
    );
  });

  it('drops dependency fields from a manifest', () => {
    assert.equal(
      withoutDependencyFields(manifest('^1.0.0')),
      withoutDependencyFields(manifest('^2.0.0')),
    );
  });

  it('treats lockfile inputs as covered and app files as direct', () => {
    assert.ok(isLockfileCovered('pnpm-lock.yaml'));
    assert.ok(isLockfileCovered('patches/expo-router@58.0.26.patch'));
    assert.ok(!isLockfileCovered('turbo.json'));
    assert.ok(!isLockfileCovered('apps/website/package.json'));
  });
});
