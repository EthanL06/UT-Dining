import { describe, expect, it } from 'vitest';
import { createFakeDb, failure, runCommand } from '../test/fake-db.ts';
import { changelogCommands } from './changelog.ts';

const entry = (version: string, overrides: Record<string, unknown> = {}) => ({
  id: `id-${version}`,
  version,
  is_published: true,
  release_date: '2026-12-01',
  summary: null,
  changes: [{ icon: 'sparkles', title: 'Something new', description: '' }],
  updated_at: '2026-12-01T00:00:00Z',
  ...overrides,
});

const seed = () => createFakeDb({ changelog: [entry('1.9.0'), entry('2.0.0'), entry('1.10.0')] });

const run = (fake: ReturnType<typeof seed>, ...argv: string[]) =>
  runCommand(changelogCommands, fake, argv);

describe('changelog commands', () => {
  it('lists entries by version, newest first', async () => {
    const { data } = await run(seed(), 'changelog', 'list');
    expect((data as { version: string }[]).map((row) => row.version)).toEqual([
      '2.0.0',
      '1.10.0',
      '1.9.0',
    ]);
  });

  it('creates a new entry as a draft', async () => {
    const fake = seed();
    await run(
      fake,
      'changelog',
      'upsert',
      '2.1.0',
      '--summary',
      'Widgets',
      '--change',
      'zap|Home Screen widgets|Open Now and more',
    );
    const created = fake.tables.changelog.find((row) => row.version === '2.1.0');
    expect(created).toMatchObject({
      is_published: false,
      summary: 'Widgets',
      changes: [{ icon: 'zap', title: 'Home Screen widgets', description: 'Open Now and more' }],
    });
  });

  it('appends a change to an existing entry and publishes it', async () => {
    const fake = createFakeDb({ changelog: [entry('2.1.0', { is_published: false })] });
    await run(fake, 'changelog', 'upsert', '2.1.0', '--add-change', 'Live Activities', '--publish');
    expect(fake.tables.changelog[0]).toMatchObject({
      is_published: true,
      changes: [
        { icon: 'sparkles', title: 'Something new' },
        { icon: 'sparkles', title: 'Live Activities' },
      ],
    });
  });

  it('refuses an entry with no changes and an empty update', async () => {
    expect(await failure(run(seed(), 'changelog', 'upsert', '3.0.0'))).toBe(
      'An entry needs at least one change. Pass --change.',
    );
    expect(await failure(run(seed(), 'changelog', 'upsert', '2.0.0'))).toBe('Nothing to change.');
  });

  it('unpublishes, and a dry run writes nothing', async () => {
    const fake = seed();
    const preview = await run(fake, 'changelog', 'unpublish', '2.0.0', '--dry-run');
    expect(preview.data).toMatchObject({ applied: false, before: true, after: false });
    expect(fake.tables.changelog.find((row) => row.version === '2.0.0')?.is_published).toBe(true);
    await run(fake, 'changelog', 'unpublish', '2.0.0');
    expect(fake.tables.changelog.find((row) => row.version === '2.0.0')?.is_published).toBe(false);
  });

  it('deletes only with --yes and names a missing version', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'changelog', 'delete', '1.9.0'))).toContain('Add --yes');
    await run(fake, 'changelog', 'delete', '1.9.0', '--yes');
    expect(fake.tables.changelog.map((row) => row.version)).toEqual(['2.0.0', '1.10.0']);
    expect(await failure(run(fake, 'changelog', 'get', '9.9.9'))).toBe(
      'No changelog entry for 9.9.9. Run `changelog list`.',
    );
  });
});
