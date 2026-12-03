import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createFakeDb, failure, runCommand } from '../test/fake-db.ts';
import { locationCommands } from './locations.ts';

const open = (ranges: [number, number][]) => ({
  isClosed: false,
  timeRanges: ranges.map(([from, to]) => ({ open: from, close: to })),
});
const closed = { isClosed: true, timeRanges: [] };
const weekdays = open([[700, 2000]]);

const hall = (id: string, name: string, order: number, colloquial: string | null = null) => ({
  id,
  name,
  colloquial_name: colloquial,
  display_order: order,
  type_id: 'type-hall',
  force_close: false,
  has_menus: true,
  meal_times: [],
  methods_of_payment: ['Bevo Pay'],
  regular_service_hours: {
    monday: weekdays,
    tuesday: weekdays,
    wednesday: weekdays,
    thursday: weekdays,
    friday: weekdays,
    saturday: closed,
    sunday: closed,
  },
});

const seed = () =>
  createFakeDb({
    location: [
      hall('j2', 'J2 Dining', 0, 'J2'),
      hall('jcl', 'JCL Dining', 1, 'JCL'),
      hall('kins', 'Kins Dining', 2),
    ],
    location_type: [
      { id: 'type-hall', name: 'Dining Hall', display_order: 0 },
      { id: 'type-cafe', name: 'Café', display_order: 1 },
    ],
    menu: [
      { id: 'm1', location_id: 'kins' },
      { id: 'm2', location_id: 'kins' },
    ],
  });

type Fake = ReturnType<typeof seed>;
const run = (fake: Fake, ...argv: string[]) => runCommand(locationCommands, fake, argv);
const row = (fake: Fake, id: string) => fake.tables.location.find((entry) => entry.id === id);
const hoursOf = (fake: Fake, id: string) =>
  (row(fake, id)?.regular_service_hours ?? {}) as Record<string, unknown>;

describe('locations commands', () => {
  it('lists locations in display order with their type names', async () => {
    const { data } = await run(seed(), 'locations', 'list');
    expect(data).toMatchObject([
      { name: 'J2 Dining', type: 'Dining Hall' },
      { name: 'JCL Dining' },
      { name: 'Kins Dining' },
    ]);
  });

  it('finds a location by colloquial name and says when a name is ambiguous', async () => {
    const fake = seed();
    await run(fake, 'locations', 'close', 'jcl');
    expect(row(fake, 'jcl')?.force_close).toBe(true);
    expect(await failure(run(fake, 'locations', 'close', 'dining'))).toContain(
      '"dining" matches 3 locations',
    );
    expect(await failure(run(fake, 'locations', 'close', 'nowhere'))).toContain(
      'No location matches "nowhere"',
    );
  });

  it('sets hours on some days and keeps the others', async () => {
    const fake = seed();
    await run(
      fake,
      'locations',
      'set-hours',
      'J2',
      '--days',
      'sat,sun',
      '--ranges',
      '10:00-14:00,17:00-20:00',
    );
    const hours = hoursOf(fake, 'j2');
    expect(hours.saturday).toEqual(
      open([
        [1000, 1400],
        [1700, 2000],
      ]),
    );
    expect(hours.monday).toEqual(weekdays);
    await run(fake, 'locations', 'set-hours', 'J2', '--days', 'weekdays', '--closed');
    expect(hoursOf(fake, 'j2').friday).toEqual(closed);
  });

  it('rejects overlapping ranges and a missing choice of hours', async () => {
    expect(
      await failure(
        run(seed(), 'locations', 'set-hours', 'J2', '--days', 'mon', '--ranges', '7am-2pm,1pm-5pm'),
      ),
    ).toContain('overlap');
    expect(await failure(run(seed(), 'locations', 'set-hours', 'J2', '--days', 'mon'))).toBe(
      'Pass exactly one of --ranges or --closed.',
    );
  });

  it('sorts meal times by start', async () => {
    const fake = seed();
    await run(
      fake,
      'locations',
      'set-meal-times',
      'kins',
      '--meal',
      'Lunch=11:00-14:00',
      '--meal',
      'Breakfast=07:00-10:30',
    );
    expect(row(fake, 'kins')?.meal_times).toEqual([
      { name: 'Breakfast', start_time: 700, end_time: 1030 },
      { name: 'Lunch', start_time: 1100, end_time: 1400 },
    ]);
  });

  it('updates fields with --set, resolving a type by name and refusing unknown fields', async () => {
    const fake = seed();
    await run(fake, 'locations', 'update', 'kins', '--set', 'type_id=Café');
    expect(row(fake, 'kins')?.type_id).toBe('type-cafe');
    expect(await failure(run(fake, 'locations', 'update', 'kins', '--set', 'secret=1'))).toContain(
      'Unknown field(s): secret',
    );
  });

  it('creates a location at the end of the list, closed every day', async () => {
    const fake = seed();
    const file = join(mkdtempSync(join(tmpdir(), 'cli-')), 'place.json');
    writeFileSync(
      file,
      JSON.stringify({ name: 'New Café', address: 'GDC', description: 'Coffee', type_id: 'Café' }),
    );
    await run(fake, 'locations', 'create', '--file', file);
    const created = fake.tables.location.find((entry) => entry.name === 'New Café');
    expect(created).toMatchObject({ type_id: 'type-cafe', display_order: 3, force_close: false });
    expect((created?.regular_service_hours as Record<string, unknown> | undefined)?.monday).toEqual(
      closed,
    );
  });

  it('moves a location and renumbers only the rows that changed', async () => {
    const fake = seed();
    const { data } = await run(fake, 'locations', 'move', 'kins', '--to', '1');
    expect(data).toMatchObject({ result: { updated: 3 } });
    expect(
      [...fake.tables.location]
        .sort((a, b) => Number(a.display_order) - Number(b.display_order))
        .map((entry) => entry.id),
    ).toEqual(['kins', 'j2', 'jcl']);
    expect(await failure(run(fake, 'locations', 'move', 'kins', '--to', '9'))).toBe(
      '--to must be a position from 1 to 3.',
    );
  });

  it('deletes only with --yes, and says how many menus go with it', async () => {
    const fake = seed();
    expect(await failure(run(fake, 'locations', 'delete', 'kins'))).toContain(
      'Deleting Kins Dining and its 2 menus',
    );
    await run(fake, 'locations', 'delete', 'kins', '--yes');
    expect(row(fake, 'kins')).toBeUndefined();
  });
});
