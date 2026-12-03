import { describe, expect, it } from 'vitest';
import { createFakeDb, failure, runCommand } from '../test/fake-db.ts';
import { menuCommands } from './menus.ts';

const category = (title: string, items: string[]) => ({
  id: title,
  title,
  food_item: items.map((name) => ({ id: name, name })),
});

const seed = () =>
  createFakeDb({
    location: [
      { id: 'j2', name: 'J2 Dining', colloquial_name: 'J2' },
      { id: 'kins', name: 'Kins Dining', colloquial_name: null },
    ],
    menu: [
      {
        id: 'm1',
        location_id: 'j2',
        date: '2026-12-03',
        name: 'Breakfast',
        menu_category: [category('Grill', ['Eggs', 'Bacon']), category('Bakery', ['Muffin'])],
      },
      {
        id: 'm2',
        location_id: 'j2',
        date: '2026-12-03',
        name: 'Lunch',
        menu_category: [category('Entrees', ['Tacos'])],
      },
      { id: 'm3', location_id: 'j2', date: '2026-12-04', name: 'Lunch', menu_category: [] },
      { id: 'm4', location_id: 'kins', date: '2026-12-03', name: 'Lunch', menu_category: [] },
    ],
  });

const run = (...argv: string[]) => runCommand(menuCommands, seed(), argv);

describe('menus commands', () => {
  it("counts each menu's categories and items for one place and day", async () => {
    const { data } = await run('menus', 'list', '--location', 'j2', '--date', '2026-12-03');
    expect(data).toEqual({
      location: 'J2 Dining',
      date: '2026-12-03',
      menus: [
        { menu: 'Breakfast', categories: 2, items: 3, id: 'm1' },
        { menu: 'Lunch', categories: 1, items: 1, id: 'm2' },
      ],
    });
  });

  it('lists the items in a menu, matching its name in any case', async () => {
    const { text } = await run(
      'menus',
      'categories',
      '--location',
      'J2',
      '--date',
      '2026-12-03',
      '--menu',
      'breakfast',
    );
    expect(text).toBe('Grill\n  - Eggs\n  - Bacon\nBakery\n  - Muffin');
  });

  it('names the menus that exist when the one asked for does not', async () => {
    expect(
      await failure(
        run('menus', 'categories', '--location', 'j2', '--date', '2026-12-03', '--menu', 'dinner'),
      ),
    ).toBe('No "dinner" menu for J2 Dining on 2026-12-03. Menus: Breakfast, Lunch.');
  });
});
