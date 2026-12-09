import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkAffectedViaApi, classifyChangedFiles } from './mobile-affected.mjs';

const sampleLock = (nextVer = '16.0.0', expoVer = '58.1.1') => `lockfileVersion: '9.0'

importers:

  apps/mobile:
    dependencies:
      expo:
        specifier: ~58.1.1
        version: ${expoVer}

  apps/website:
    dependencies:
      next:
        specifier: ^16.0.0
        version: ${nextVer}

snapshots:

  expo@${expoVer}: {}

  next@${nextVer}: {}
`;

const mockResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

describe('classifyChangedFiles', () => {
  it('skips non-app files, tests and docs across all modes', () => {
    const changed = [
      'apps/website/app/page.tsx',
      'apps/dashboard/lib/foo.ts',
      'apps/mobile/utils/filter.test.ts',
      'packages/core/src/hours.test.ts',
      'apps/mobile/AGENTS.md',
    ];
    for (const mode of ['preview', 'e2e', 'screenshots']) {
      assert.equal(classifyChangedFiles({ changed, mode }).status, 'unaffected');
    }
  });

  it('distinguishes e2e flows between preview, e2e and screenshots', () => {
    const changed = ['apps/mobile/e2e/flows/map.yaml'];
    assert.equal(classifyChangedFiles({ changed, mode: 'preview' }).status, 'unaffected');
    assert.equal(classifyChangedFiles({ changed, mode: 'screenshots' }).status, 'unaffected');
    assert.equal(classifyChangedFiles({ changed, mode: 'e2e' }).status, 'affected');
  });

  it('flags runtime mobile, core, fonts and patches as affected', () => {
    assert.equal(
      classifyChangedFiles({ changed: ['packages/fonts/RobotoFlex.ttf'], mode: 'preview' }).status,
      'affected',
    );
    assert.equal(
      classifyChangedFiles({ changed: ['patches/react-native-screens.patch'], mode: 'e2e' }).status,
      'affected',
    );
  });

  it('requests lockfile check when only lockfile/manifest files changed', () => {
    assert.equal(
      classifyChangedFiles({
        changed: ['pnpm-lock.yaml', 'apps/updates/package.json'],
        mode: 'e2e',
      }).status,
      'check-lockfile',
    );
  });
});

describe('checkAffectedViaApi', () => {
  it('skips when compare API returns only unrelated files', async () => {
    const calls = [];
    const fetcher = async (url) => {
      calls.push(url);
      return mockResponse(200, {
        files: [{ filename: 'apps/dashboard/app/page.tsx' }, { filename: 'apps/mobile/README.md' }],
      });
    };
    const res = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: 'aaaa',
      head: 'bbbb',
      mode: 'e2e',
      fetcher,
    });
    assert.equal(res.affected, false);
    assert.equal(calls.length, 1);
  });

  it('skips non-mobile lockfile bump and builds mobile lockfile bump', async () => {
    const makeFetcher = (headLock) => async (url) => {
      if (url.includes('/compare/')) {
        return mockResponse(200, {
          merge_base_commit: { sha: 'base1' },
          files: [{ filename: 'pnpm-lock.yaml' }, { filename: 'apps/website/package.json' }],
        });
      }
      if (url.includes('pnpm-lock.yaml?ref=base1')) return mockResponse(200, sampleLock('16.0.0'));
      if (url.includes('pnpm-lock.yaml?ref=head1')) return mockResponse(200, headLock);
      if (url.includes('pnpm-workspace.yaml')) return mockResponse(200, 'packages:\n  - apps/*\n');
      if (url.includes('package.json')) return mockResponse(200, '{"name":"root"}');
      return mockResponse(404, '');
    };

    const webOnly = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: 'base1',
      head: 'head1',
      mode: 'e2e',
      fetcher: makeFetcher(sampleLock('16.1.0', '58.1.1')),
    });
    assert.equal(webOnly.affected, false);

    const mobileBump = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: 'base1',
      head: 'head1',
      mode: 'e2e',
      fetcher: makeFetcher(sampleLock('16.0.0', '58.1.2')),
    });
    assert.equal(mobileBump.affected, true);
  });

  it('falls back to affected=true on missing base, API error or 300-file cap', async () => {
    const zero = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: '0000000000000000000000000000000000000000',
      head: 'bbbb',
    });
    assert.equal(zero.affected, true);

    const errRes = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: 'aaaa',
      head: 'bbbb',
      fetcher: async () => mockResponse(500, {}),
    });
    assert.equal(errRes.affected, true);

    const capped = await checkAffectedViaApi({
      repo: 'EthanL06/UT-Dining',
      base: 'aaaa',
      head: 'bbbb',
      fetcher: async () =>
        mockResponse(200, {
          files: Array.from({ length: 300 }, (_, i) => ({ filename: `docs/f${i}.md` })),
        }),
    });
    assert.equal(capped.affected, true);
  });
});
