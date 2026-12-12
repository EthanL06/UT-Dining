export interface SqlConnection {
  exec: (sql: string) => void;
  rows: (sql: string) => Record<string, unknown>[];
  run: (sql: string, params: unknown[]) => void;
}

export const CACHE_TABLES = [
  'food_item',
  'menu_category',
  'menu',
  'nutrition',
  'allergens',
  'location',
  'location_type',
  'dish_score',
  'app_information',
] as const;

export const USER_TABLES = [
  'notification_type',
  'notifications',
  'personal_notifications',
  'favorites',
] as const;

export type SavedRows = Record<string, Record<string, unknown>[]>;

const quote = (name: string) => `\`${name.replaceAll('`', '``')}\``;

const existingTables = (connection: SqlConnection) =>
  new Set(
    connection
      .rows("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => String(row.name)),
  );

const inTransaction = (connection: SqlConnection, task: () => void) => {
  connection.exec('BEGIN');
  try {
    task();
    connection.exec('COMMIT');
  } catch (error) {
    connection.exec('ROLLBACK');
    throw error;
  }
};

export const clearCachedTables = (connection: SqlConnection) => {
  const tables = existingTables(connection);
  inTransaction(connection, () => {
    for (const table of CACHE_TABLES) {
      if (tables.has(table)) connection.exec(`DELETE FROM ${quote(table)}`);
    }
  });
};

export const saveUserRows = (connection: SqlConnection): SavedRows => {
  const tables = existingTables(connection);
  const saved: SavedRows = {};
  for (const table of USER_TABLES) {
    if (!tables.has(table)) continue;
    try {
      saved[table] = connection.rows(`SELECT * FROM ${quote(table)}`);
    } catch {
      saved[table] = [];
    }
  }
  return saved;
};

export const restoreUserRows = (connection: SqlConnection, saved: SavedRows) => {
  let restored = 0;
  inTransaction(connection, () => {
    for (const table of USER_TABLES) {
      const rows = saved[table] ?? [];
      if (rows.length === 0) continue;
      const columns = new Set(
        connection.rows(`PRAGMA table_info(${quote(table)})`).map((row) => String(row.name)),
      );
      for (const row of rows) {
        const keys = Object.keys(row).filter((key) => columns.has(key));
        if (keys.length === 0) continue;
        try {
          connection.run(
            `INSERT OR IGNORE INTO ${quote(table)} (${keys.map(quote).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
            keys.map((key) => row[key]),
          );
          restored += 1;
        } catch {}
      }
    }
  });
  return restored;
};

export type LocalDatabaseResult =
  | { status: 'ready'; recovery: 'none' | 'cleared' | 'rebuilt' }
  | { status: 'failed'; stage: 'open' | 'migrate'; error: unknown };

export type LocalDatabaseState = { status: 'opening' } | LocalDatabaseResult;

export interface LocalDatabaseSteps {
  open: () => SqlConnection;
  migrate: () => Promise<void>;
  rebuild: () => Promise<SqlConnection>;
  onRecovered: (recovery: 'cleared' | 'rebuilt') => void;
  onStepFailed: (step: 'migrate' | 'clear' | 'rebuild', error: unknown) => void;
}

export const prepareLocalDatabase = async (
  steps: LocalDatabaseSteps,
): Promise<LocalDatabaseResult> => {
  let connection: SqlConnection;
  try {
    connection = steps.open();
  } catch (error) {
    return { status: 'failed', stage: 'open', error };
  }

  try {
    await steps.migrate();
    return { status: 'ready', recovery: 'none' };
  } catch (error) {
    steps.onStepFailed('migrate', error);
  }

  try {
    clearCachedTables(connection);
    await steps.migrate();
    steps.onRecovered('cleared');
    return { status: 'ready', recovery: 'cleared' };
  } catch (error) {
    steps.onStepFailed('clear', error);
  }

  try {
    const saved = saveUserRows(connection);
    const fresh = await steps.rebuild();
    restoreUserRows(fresh, saved);
    steps.onRecovered('rebuilt');
    return { status: 'ready', recovery: 'rebuilt' };
  } catch (error) {
    steps.onStepFailed('rebuild', error);
    return { status: 'failed', stage: 'migrate', error };
  }
};
