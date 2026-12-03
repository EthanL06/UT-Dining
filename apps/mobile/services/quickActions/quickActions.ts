import { toCentralTime } from '@ut-dining/core';
import { asc, eq } from 'drizzle-orm';
import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';
import { type DrizzleDB, todaysFavoriteMenuRows } from '~/services/database/database';
import * as schema from '~/services/database/schema';
import {
  hallQuickActions,
  type QuickActionFavoriteInput,
  type QuickActionHallInput,
} from '~/utils/quickActions';

const DINING_HALL_TYPE = 'Dining Hall';

const readHalls = (db: DrizzleDB, useColloquialNames: boolean): QuickActionHallInput[] =>
  db
    .select({ location: schema.location, type: schema.location_type.name })
    .from(schema.location)
    .innerJoin(schema.location_type, eq(schema.location.type_id, schema.location_type.id))
    .orderBy(asc(schema.location_type.display_order), asc(schema.location.display_order))
    .all()
    .flatMap(({ location, type }) =>
      location.name
        ? [
            {
              name: location.name,
              label: (useColloquialNames && location.colloquial_name) || location.name,
              isDiningHall: type === DINING_HALL_TYPE,
              hasMenus: location.has_menus,
            },
          ]
        : [],
    );

const readFavorites = (db: DrizzleDB, now: Date): QuickActionFavoriteInput[] => {
  const saved = db
    .select({ name: schema.favorites.name, location: schema.favorites.location_name })
    .from(schema.favorites)
    .all();
  const served = new Set(
    todaysFavoriteMenuRows(
      db,
      saved.map((row) => row.name),
      toCentralTime(now).date,
    ).map((row) => `${row.name}|${row.location}`),
  );
  return saved.map((row) => ({
    location: row.location,
    servedToday: served.has(`${row.name}|${row.location}`),
  }));
};

export const updateQuickActions = async (db: DrizzleDB, useColloquialNames: boolean) => {
  if (Platform.OS !== 'ios') return;
  const actions = hallQuickActions(
    readHalls(db, useColloquialNames),
    readFavorites(db, new Date()),
  );
  await QuickActions.setItems(actions);
};

export const takePendingQuickAction = () => QuickActions.takePending();

export const onQuickAction = (listener: (action: QuickActions.Action) => void) =>
  QuickActions.addListener(listener);
