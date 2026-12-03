import { type DishScore, dishScoreKey } from '@ut-dining/core';
import { eq } from 'drizzle-orm';
import * as schema from './schema';
import type { DrizzleDB } from './types';

export const getDishScores = async (db: DrizzleDB): Promise<Map<string, DishScore>> => {
  const rows = await db
    .select({
      locationName: schema.location.name,
      dish: schema.dish_score.dish,
      liked: schema.dish_score.liked,
      total: schema.dish_score.total,
    })
    .from(schema.dish_score)
    .innerJoin(schema.location, eq(schema.location.id, schema.dish_score.location_id));
  return new Map(
    rows.flatMap((row) =>
      row.locationName
        ? [[dishScoreKey(row.locationName, row.dish), { liked: row.liked, total: row.total }]]
        : [],
    ),
  );
};

export const getLocationIdByName = async (db: DrizzleDB, name: string) => {
  const rows = await db
    .select({ id: schema.location.id })
    .from(schema.location)
    .where(eq(schema.location.name, name))
    .limit(1);
  return rows[0]?.id ?? null;
};
