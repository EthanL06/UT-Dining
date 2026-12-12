import { drizzle } from 'drizzle-orm/expo-sqlite';
import { deleteDatabaseSync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import * as schema from './schema';
import type { DrizzleDB } from './types';

export const DATABASE_NAME = 'database.db';

export const BUSY_TIMEOUT_MS = 10_000;

export const CONNECTION_PRAGMAS = `PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}; PRAGMA journal_mode = WAL;`;

export const configureConnection = (database: SQLiteDatabase) =>
  database.execAsync(CONNECTION_PRAGMAS);

let writer: DrizzleDB | null = null;

export const getWriterDb = (): DrizzleDB => {
  if (writer) return writer;
  const connection = openDatabaseSync(DATABASE_NAME);
  try {
    connection.execSync(CONNECTION_PRAGMAS);
  } catch (error) {
    connection.closeSync();
    throw error;
  }
  writer = drizzle(connection, { schema });
  return writer;
};

export const deleteLocalDatabase = () => {
  const open = writer;
  writer = null;
  open?.$client.closeSync();
  deleteDatabaseSync(DATABASE_NAME);
};
