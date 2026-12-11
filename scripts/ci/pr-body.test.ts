import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addedLines, checkPullRequest, type PullRequest } from './pr-body.ts';

const base: PullRequest = {
  body: 'Closes #1',
  author: 'agent',
  authorType: 'User',
  base: 'staging',
  labels: [],
  files: ['apps/mobile/hooks/useThing.ts'],
};

describe('PR body check', () => {
  it('reads added lines from a diff', () => {
    const diff = [
      '+++ b/apps/mobile/a.ts',
      '@@ -1 +1 @@',
      '-old',
      '+new line',
      '+++ b/README.md',
      '+x',
    ].join('\n');
    assert.deepEqual(addedLines(diff), ['apps/mobile/a.ts\tnew line', 'README.md\tx']);
  });

  it('asks for the privacy policy when app code starts recording or sending data', () => {
    const added = ["apps/mobile/hooks/useThing.ts\t  posthog.capture('thing_opened', { id });"];
    assert.equal(checkPullRequest({ ...base, added }).length, 1);
    assert.deepEqual(
      checkPullRequest({
        ...base,
        added,
        files: [...base.files, 'apps/website/content/privacy-policy.md'],
      }),
      [],
    );
    assert.deepEqual(
      checkPullRequest({
        ...base,
        added,
        body: 'Closes #1\n\nPrivacy policy: no change, the event already exists.',
      }),
      [],
    );
  });

  it('ignores tests, other apps and plain reads', () => {
    const added = [
      "apps/mobile/hooks/useThing.test.ts\tposthog.capture('x')",
      "apps/dashboard/app/action.ts\tawait supabase.from('a').insert(row)",
      "apps/mobile/hooks/useThing.ts\tconst { data } = await supabase.rpc('get_menu')",
    ];
    assert.deepEqual(checkPullRequest({ ...base, added }), []);
  });

  it('asks a feat PR for the README Features list', () => {
    assert.equal(checkPullRequest({ ...base, title: 'feat(mobile): add events' }).length, 1);
    assert.deepEqual(
      checkPullRequest({
        ...base,
        title: 'feat(mobile): add events',
        files: [...base.files, 'README.md'],
      }),
      [],
    );
    assert.deepEqual(
      checkPullRequest({
        ...base,
        title: 'feat: add a dev script',
        body: 'Closes #1\n\nFeatures list: no change, a dev tool.',
      }),
      [],
    );
    assert.deepEqual(checkPullRequest({ ...base, title: 'fix(mobile): keep the pin' }), []);
  });
});
