import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import migrations from '~/drizzle/migrations';
import { posthogClient } from '~/services/analytics/posthog';
import { deleteLocalDatabase, getWriterDb } from '~/services/database/connection';
import {
  type LocalDatabaseState,
  type LocalDatabaseSteps,
  prepareLocalDatabase,
  type SqlConnection,
} from '~/services/database/localDatabase';
import { useDataSyncStore } from '~/store/useDataSyncStore';
import { log } from '~/utils/log';

const toSqlConnection = (database: SQLiteDatabase): SqlConnection => ({
  exec: (sql) => database.execSync(sql),
  rows: (sql) => database.getAllSync<Record<string, unknown>>(sql),
  run: (sql, params) => {
    database.runSync(sql, params as never);
  },
});

const steps: LocalDatabaseSteps = {
  open: () => toSqlConnection(getWriterDb().$client),
  migrate: () => migrate(getWriterDb(), migrations),
  rebuild: async () => {
    deleteLocalDatabase();
    await migrate(getWriterDb(), migrations);
    return toSqlConnection(getWriterDb().$client);
  },
  onRecovered: (recovery) => {
    useDataSyncStore.getState().resetSyncedVersions();
    posthogClient?.capture('local_database_recovered', { recovery });
  },
  onStepFailed: (step, error) => {
    log.error('Local database step failed', error, { source: 'sqlite-migration', step });
  },
};

export const useLocalDatabase = () => {
  const [state, setState] = useState<LocalDatabaseState>({ status: 'opening' });

  const prepare = useCallback(() => {
    setState({ status: 'opening' });
    prepareLocalDatabase(steps)
      .then(setState)
      .catch((error: unknown) => setState({ status: 'failed', stage: 'migrate', error }));
  }, []);

  useEffect(prepare, [prepare]);

  useEffect(() => {
    if (state.status !== 'failed') return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') prepare();
    });
    return () => subscription.remove();
  }, [state.status, prepare]);

  return { state, retry: prepare };
};
