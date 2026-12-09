import { describe, expect, it } from 'vitest';
import { createFakeDb, failure, runCommand } from '../test/fake-db.ts';
import { configCommands } from './config.ts';

const info = () => ({
  id: 'info',
  about_title: 'About',
  about_description: 'Menus for UT',
  app_version: '2.0.0',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  support_links: [
    { id: 'l2', order: 2, label: 'Email', url: 'mailto:help@example.com' },
    { id: 'l1', order: 1, label: 'Feedback board', url: 'https://example.com/board' },
  ],
  credits_contributors: [{ id: 'c1', order: 1, name: 'Ethan' }],
});

const seed = () => createFakeDb({ app_information: [info()] });
type Fake = ReturnType<typeof seed>;
const run = (fake: Fake, ...argv: string[]) => runCommand(configCommands, fake, argv);
const saved = (fake: Fake) => fake.tables.app_information[0];

describe('config commands', () => {
  it('changes only the About fields that were passed', async () => {
    const fake = seed();
    await run(fake, 'config', 'set-about', '--title', 'About UT Dining');
    expect(saved(fake)).toMatchObject({
      about_title: 'About UT Dining',
      about_description: 'Menus for UT',
    });
    expect(await failure(run(fake, 'config', 'set-about'))).toBe(
      'Pass --title and/or --description.',
    );
  });

  it('creates the settings row when there is none', async () => {
    const fake = createFakeDb({ app_information: [] });
    await run(fake, 'config', 'set-about', '--description', 'Hello');
    expect(fake.tables.app_information).toHaveLength(1);
    expect(saved(fake)).toMatchObject({ about_description: 'Hello' });
  });

  it('needs --yes to raise the required app version', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'config', 'set-app-version', '2.1.0'))).toContain('--yes');
    expect(saved(fake).app_version).toBe('2.0.0');
    await run(fake, 'config', 'set-app-version', '2.1.0', '--yes');
    expect(saved(fake).app_version).toBe('2.1.0');
  });

  it('sets the votes a dish needs before its score shows', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'config', 'set-min-ratings', '0'))).toContain('1 or more');
    await run(fake, 'config', 'set-min-ratings', '3');
    expect(saved(fake).min_dish_ratings).toBe(3);
  });

  it('changes one How Busy threshold and keeps the rest', async () => {
    const fake = seed();
    await run(fake, 'config', 'set-crowd', 'report_window_minutes', '30');
    expect(saved(fake).crowd_settings).toMatchObject({
      report_window_minutes: 30,
      busy_from: 0.3,
    });
    const { data } = await run(fake, 'config', 'crowd');
    expect(data).toContainEqual(
      expect.objectContaining({ key: 'report_window_minutes', value: 30, default: 20 }),
    );
  });

  it('refuses unknown How Busy keys and bad numbers', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'config', 'set-crowd', 'nope', '1'))).toContain(
      'not a How Busy setting',
    );
    expect(await failure(run(fake, 'config', 'set-crowd', 'busy_from', '0.9'))).toContain(
      'above Busy from',
    );
    expect(await failure(run(fake, 'config', 'set-crowd', 'min_peak_sessions', 'x'))).toContain(
      'needs a number',
    );
  });

  it('turns a feature off and back on, keeping the other switches', async () => {
    const fake = seed();
    await run(fake, 'config', 'set-switch', 'sharing', 'off');
    await run(fake, 'config', 'set-switch', 'ratings', 'off');
    expect(saved(fake).feature_switches).toEqual({ sharing: false, ratings: false });
    await run(fake, 'config', 'set-switch', 'sharing', 'on');
    expect(saved(fake).feature_switches).toEqual({ ratings: false });
    const { data } = await run(fake, 'config', 'switches');
    expect(data).toContainEqual(expect.objectContaining({ switch: 'ratings', state: 'off' }));
    expect(data).toContainEqual(expect.objectContaining({ switch: 'sharing', state: 'on' }));
  });

  it('refuses unknown switches and states', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'config', 'set-switch', 'maps', 'off'))).toContain(
      'not a switch',
    );
    expect(await failure(run(fake, 'config', 'set-switch', 'ratings', 'maybe'))).toContain(
      'on or off',
    );
  });

  it('sets and clears the update message', async () => {
    const fake = seed();
    await run(fake, 'config', 'set-update-message', '  Fixes a crash   on the map. ');
    expect(saved(fake).update_message).toBe('Fixes a crash on the map.');
    await run(fake, 'config', 'set-update-message', '--clear');
    expect(saved(fake).update_message).toBeNull();
  });

  it('lists support links in order and adds one at a position', async () => {
    const fake = seed();
    const { data } = await run(fake, 'support-links', 'list');
    expect((data as { label: string }[]).map((link) => link.label)).toEqual([
      'Feedback board',
      'Email',
    ]);
    await run(
      fake,
      'support-links',
      'add',
      '--label',
      'Status',
      '--url',
      'https://status.example.com',
      '--position',
      '1',
    );
    expect(saved(fake).support_links).toMatchObject([
      { label: 'Status', order: 1 },
      { label: 'Feedback board', order: 2 },
      { label: 'Email', order: 3 },
    ]);
  });

  it('refuses links that are not http(s) or mailto', async () => {
    expect(
      await failure(
        run(seed(), 'support-links', 'add', '--label', 'Bad', '--url', 'javascript:alert(1)'),
      ),
    ).toBe('"javascript:alert(1)" is not an http(s) or mailto: URL.');
  });

  it('finds an item by part of its label, and removes it with --yes', async () => {
    const fake = seed();
    await run(fake, 'support-links', 'update', 'feedback', '--url', 'https://example.com/new');
    expect(saved(fake).support_links).toMatchObject([
      { label: 'Feedback board', url: 'https://example.com/new' },
      { label: 'Email' },
    ]);
    await run(fake, 'support-links', 'remove', 'email', '--yes');
    expect(saved(fake).support_links).toMatchObject([{ label: 'Feedback board', order: 1 }]);
  });

  it('moves and renames credits', async () => {
    const fake = seed();
    await run(fake, 'credits', 'add', '--name', 'Alex');
    await run(fake, 'credits', 'move', 'alex', '--to', '1');
    await run(fake, 'credits', 'update', 'ethan', '--name', 'Ethan L.');
    expect(saved(fake).credits_contributors).toMatchObject([
      { name: 'Alex', order: 1 },
      { name: 'Ethan L.', order: 2 },
    ]);
  });
});
