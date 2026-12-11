import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type Context, guard, PROD_REF } from './agent-guard.ts';

const linux: Context = { platform: 'linux', linkedRef: null };
const mac: Context = { platform: 'darwin', linkedRef: null };
const prodClone: Context = { platform: 'darwin', linkedRef: PROD_REF };

const decision = (command: string, context: Context = linux) =>
  guard(command, context)?.decision ?? 'allow';

describe('agent guard', () => {
  it('blocks force pushes and direct pushes to protected branches', () => {
    assert.equal(decision('git push --force origin claude/x'), 'deny');
    assert.equal(decision('git push -f origin claude/x'), 'deny');
    assert.equal(decision('git push origin +claude/x'), 'deny');
    assert.equal(decision('git push origin staging'), 'deny');
    assert.equal(decision('git push origin HEAD:main'), 'deny');
    assert.equal(decision('git push -u origin claude/x'), 'allow');
    assert.equal(
      decision(
        'git fetch origin staging && git merge --no-edit FETCH_HEAD && git push -u origin claude/x',
      ),
      'allow',
    );
  });

  it('blocks skipping hooks', () => {
    assert.equal(decision('git commit --no-verify -m x'), 'deny');
    assert.equal(decision('LEFTHOOK=0 git push'), 'deny');
  });

  it('guards production Supabase', () => {
    assert.equal(decision(`supabase link --project-ref ${PROD_REF}`), 'deny');
    assert.equal(decision('supabase link --project-ref bdnlfwyfgvaployvrivk'), 'allow');
    assert.equal(decision('pnpm exec supabase db push', prodClone), 'ask');
    assert.equal(decision('pnpm exec supabase db push --dry-run', prodClone), 'allow');
    assert.equal(decision('supabase db push', mac), 'allow');
  });

  it('asks before a push that reaches every phone', () => {
    assert.equal(decision('pnpm -s admin notifications send --title A --body B --send'), 'ask');
    assert.equal(
      decision('pnpm -s admin notifications send --title A --body B --send --prod'),
      'ask',
    );
    assert.match(
      guard('pnpm -s admin notifications send --title A --body B --send --prod', linux)?.reason ??
        '',
      /production/,
    );
    assert.equal(
      decision('pnpm -s admin notifications send --title A --body B --device abc --send'),
      'allow',
    );
    assert.equal(decision('pnpm -s admin notifications send --title A --body B'), 'allow');
  });

  it('asks before production data writes without a dry run', () => {
    assert.equal(decision('pnpm -s admin locations open pastissimo --prod'), 'ask');
    assert.equal(decision('pnpm -s admin locations open pastissimo --prod --dry-run'), 'allow');
    assert.equal(decision('pnpm -s admin locations open pastissimo'), 'allow');
  });

  it("keeps builds off Ethan's Mac and the EAS quota", () => {
    assert.equal(
      decision('npx eas-cli@latest build --profile development --platform ios', mac),
      'deny',
    );
    assert.equal(decision('eas build --local --profile preview', mac), 'deny');
    assert.equal(decision('eas build --profile development --platform ios'), 'ask');
    assert.equal(decision('eas build --local --profile preview'), 'allow');
    assert.equal(decision('gh workflow run ios-build.yml --ref staging', mac), 'allow');
  });

  it('asks before App Store releases and production updates', () => {
    assert.equal(decision('eas submit --platform ios'), 'ask');
    assert.equal(decision('npx eas-cli@latest update --channel production --platform ios'), 'ask');
    assert.equal(
      decision('make ota-publish CHANNEL=production ARGS="--production --dry-run"'),
      'allow',
    );
    assert.equal(decision('make ota-publish CHANNEL=production ARGS=--production'), 'ask');
    assert.equal(decision('gh workflow run ota-production.yml --ref main -f dry_run=false'), 'ask');
    assert.equal(
      decision('gh workflow run ota-production.yml --ref main -f dry_run=true'),
      'allow',
    );
    assert.equal(decision('gh workflow run release.yml --ref main'), 'ask');
    assert.equal(decision('eas update --channel staging'), 'allow');
  });

  it('asks before heavy load tests', () => {
    assert.equal(decision('make load-test PROFILE=stress'), 'ask');
    assert.equal(decision('make load-test PROFILE=smoke'), 'allow');
  });

  it('lets ordinary work through', () => {
    for (const command of [
      'make verify',
      'git status',
      'rg --prod docs',
      'make db-push-dev ARGS=--apply',
    ]) {
      assert.equal(decision(command), 'allow', command);
    }
  });
});
