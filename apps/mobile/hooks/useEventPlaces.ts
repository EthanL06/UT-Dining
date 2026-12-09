import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import * as schema from '~/services/database/schema';
import { useDatabase } from './useDatabase';

export interface EventPlace {
  id: string;
  name: string;
  hasMenus: boolean;
}

export const useEventPlaces = (): EventPlace[] => {
  const db = useDatabase();
  const { data } = useLiveQuery(
    db
      .select({
        id: schema.location.id,
        name: schema.location.name,
        hasMenus: schema.location.has_menus,
      })
      .from(schema.location),
  );
  return useMemo(
    () =>
      data.flatMap((row) =>
        row.name ? [{ id: row.id, name: row.name, hasMenus: row.hasMenus }] : [],
      ),
    [data],
  );
};
