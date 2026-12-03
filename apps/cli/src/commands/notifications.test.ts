import { describe, expect, it } from 'vitest';
import { createFakeDb, failure, runCommand } from '../test/fake-db.ts';
import { notificationCommands } from './notifications.ts';

const seed = () =>
  createFakeDb(
    {
      notification_types: [
        { id: 't-loc', name: 'Location Update' },
        { id: 't-sys', name: 'System Announcement' },
      ],
      user_devices: [
        { device_id: 'a', push_token: 'ExponentPushToken[1]' },
        { device_id: 'b', push_token: 'ExponentPushToken[2]' },
        { device_id: 'c', push_token: 'ExponentPushToken[2]' },
        { device_id: 'd', push_token: null },
      ],
      notifications: [
        {
          id: 'n1',
          title: 'Later',
          body: 'Soon',
          sent: false,
          scheduled_at: '2099-01-01T15:00:00Z',
          created_at: '2026-12-01T00:00:00Z',
        },
        {
          id: 'n2',
          title: 'Done',
          body: 'Sent',
          sent: true,
          scheduled_at: null,
          created_at: '2026-12-02T00:00:00Z',
        },
      ],
    },
    { invoke: () => ({ data: { sent: 2 }, error: null }) },
  );

type Fake = ReturnType<typeof seed>;
const run = (fake: Fake, ...argv: string[]) => runCommand(notificationCommands, fake, argv);
const message = ['--title', 'J2 is closed', '--body', 'Closed today.', '--type', 'location'];

describe('notifications send', () => {
  it('previews by default and counts each push token once', async () => {
    const fake = seed();
    const { data, text } = await run(fake, 'notifications', 'send', ...message);
    expect(data).toMatchObject({ applied: false, type: 'Location Update', devices: 2 });
    expect(text).toContain('To send: add --send --confirm-devices 2');
    expect(fake.invocations).toEqual([]);
  });

  it('refuses a stale device count, then sends with the current one', async () => {
    const fake = seed();
    expect(
      await failure(
        run(fake, 'notifications', 'send', ...message, '--send', '--confirm-devices', '5'),
      ),
    ).toContain('--confirm-devices must be the current device count (2)');
    expect(fake.invocations).toEqual([]);
    const { text } = await run(
      fake,
      'notifications',
      'send',
      ...message,
      '--send',
      '--confirm-devices',
      '2',
    );
    expect(text).toBe('Sent to 2 devices.');
    expect(fake.invocations).toEqual([
      {
        name: 'manual-push-notification',
        body: {
          title: 'J2 is closed',
          body: 'Closed today.',
          redirect_url: undefined,
          type: 't-loc',
        },
      },
    ]);
  });

  it('sends to one device without a count, and refuses a device with no token', async () => {
    const fake = seed();
    await run(fake, 'notifications', 'send', ...message, '--device', 'a', '--send');
    expect(fake.invocations[0].body).toMatchObject({ device_ids: ['a'] });
    expect(
      await failure(run(fake, 'notifications', 'send', ...message, '--device', 'd', '--send')),
    ).toContain('no phone with a push token has device id d');
  });

  it('names the types when one does not match', async () => {
    expect(
      await failure(
        run(seed(), 'notifications', 'send', '--title', 'x', '--body', 'y', '--type', 'promo'),
      ),
    ).toContain('Types: Location Update, System Announcement');
  });
});

describe('notifications schedule, scheduled and cancel', () => {
  it('schedules only with --send', async () => {
    const fake = seed();
    const at = ['--at', '2099-03-01T15:00:00Z'];
    await run(fake, 'notifications', 'schedule', ...at, ...message);
    expect(fake.tables.notifications).toHaveLength(2);
    await run(fake, 'notifications', 'schedule', ...at, ...message, '--send');
    expect(fake.tables.notifications[2]).toMatchObject({
      title: 'J2 is closed',
      type: 't-loc',
      scheduled_at: '2099-03-01T15:00:00.000Z',
    });
  });

  it('lists unsent scheduled rows and cancels one, but not a sent one', async () => {
    const fake = seed();
    const { data } = await run(fake, 'notifications', 'scheduled');
    expect((data as { id: string }[]).map((row) => row.id)).toEqual(['n1']);
    expect(await failure(run(fake, 'notifications', 'cancel', 'n2'))).toBe(
      'That notification was already sent, so it cannot be cancelled.',
    );
    await run(fake, 'notifications', 'cancel', 'n1');
    expect(fake.tables.notifications.map((row) => row.id)).toEqual(['n2']);
  });
});
