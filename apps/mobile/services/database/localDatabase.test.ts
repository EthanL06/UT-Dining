import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { type LocalDatabaseSteps, prepareLocalDatabase, type SqlConnection } from './localDatabase';

const drizzleDir = fileURLToPath(new URL('../../drizzle/', import.meta.url));
const journal = JSON.parse(readFileSync(`${drizzleDir}meta/_journal.json`, 'utf8')) as {
  entries: { tag: string; when: number }[];
};

const migrateTo = (sqlite: DatabaseSync, count = journal.entries.length) => {
  sqlite.exec(
    'CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)',
  );
  const last = sqlite
    .prepare('SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1')
    .get() as { created_at: number } | undefined;
  sqlite.exec('BEGIN');
  try {
    for (const entry of journal.entries.slice(0, count)) {
      if (last && Number(last.created_at) >= entry.when) continue;
      const source = readFileSync(`${drizzleDir}${entry.tag}.sql`, 'utf8');
      for (const statement of source.split('--> statement-breakpoint')) sqlite.exec(statement);
      sqlite
        .prepare('INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)')
        .run('', entry.when);
    }
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
};

const connect = (sqlite: DatabaseSync): SqlConnection => ({
  exec: (sql) => sqlite.exec(sql),
  rows: (sql) => sqlite.prepare(sql).all() as Record<string, unknown>[],
  run: (sql, params) => {
    sqlite.prepare(sql).run(...(params as (string | number | null)[]));
  },
});

const openSqlite = () =>
  new DatabaseSync(':memory:', {
    enableDoubleQuotedStringLiterals: true,
    enableForeignKeyConstraints: false,
  });

let sqlite: DatabaseSync;
let events: string[];

const steps = (overrides: Partial<LocalDatabaseSteps> = {}): LocalDatabaseSteps => ({
  open: () => connect(sqlite),
  migrate: async () => migrateTo(sqlite),
  rebuild: async () => {
    sqlite.close();
    sqlite = openSqlite();
    migrateTo(sqlite);
    return connect(sqlite);
  },
  onRecovered: (recovery) => events.push(`recovered:${recovery}`),
  onStepFailed: (step) => events.push(`failed:${step}`),
  ...overrides,
});

const count = (table: string) =>
  (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

const addFavorite = (name: string) =>
  sqlite
    .prepare(
      'INSERT INTO favorites (name, location_name, menu_name, category_name, date_added) VALUES (?, ?, ?, ?, ?)',
    )
    .run(name, 'J2 Dining', 'Lunch', 'Entrees', '2025-05-01');

beforeEach(() => {
  sqlite = openSqlite();
  events = [];
});

describe('prepareLocalDatabase', () => {
  it('migrates a fresh install without recovery', async () => {
    expect(await prepareLocalDatabase(steps())).toEqual({ status: 'ready', recovery: 'none' });
    expect(events).toEqual([]);
  });

  it('recovers a phone upgrading from an old version with saved menus', async () => {
    migrateTo(sqlite, 7);
    sqlite.exec("INSERT INTO menu (id, name, location_id) VALUES (1, 'Lunch', 'j2')");
    addFavorite('Orange Chicken');
    expect(() => migrateTo(sqlite)).toThrow('Cannot add a NOT NULL column');

    const result = await prepareLocalDatabase(steps());

    expect(result).toEqual({ status: 'ready', recovery: 'cleared' });
    expect(events).toEqual(['failed:migrate', 'recovered:cleared']);
    expect(count('menu')).toBe(0);
    expect(count('favorites')).toBe(1);
    expect(count('__drizzle_migrations')).toBe(journal.entries.length);
  });

  it('rebuilds and keeps favorites and notifications when clearing is not enough', async () => {
    migrateTo(sqlite);
    addFavorite('Orange Chicken');
    sqlite.exec(
      "INSERT INTO notifications (id, title, body, sent_at) VALUES ('n1', 'Finals', 'Good luck', '2026-12-10T12:00:00-06:00')",
    );
    let calls = 0;
    const result = await prepareLocalDatabase(
      steps({
        migrate: async () => {
          calls += 1;
          throw new Error('table `menu` already exists');
        },
      }),
    );

    expect(result).toEqual({ status: 'ready', recovery: 'rebuilt' });
    expect(calls).toBe(2);
    expect(events).toEqual(['failed:migrate', 'failed:clear', 'recovered:rebuilt']);
    expect(count('favorites')).toBe(1);
    expect(count('notifications')).toBe(1);
  });

  it('reports a database that cannot be opened instead of throwing', async () => {
    const result = await prepareLocalDatabase(
      steps({
        open: () => {
          throw new Error('disk I/O error');
        },
      }),
    );
    expect(result).toMatchObject({ status: 'failed', stage: 'open' });
  });

  it('reports a failed rebuild', async () => {
    const result = await prepareLocalDatabase(
      steps({
        migrate: async () => {
          throw new Error('broken');
        },
        rebuild: async () => {
          throw new Error('disk I/O error');
        },
      }),
    );
    expect(result).toMatchObject({ status: 'failed', stage: 'migrate' });
    expect(events).toEqual(['failed:migrate', 'failed:clear', 'failed:rebuild']);
  });
});
