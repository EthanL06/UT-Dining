import type { AdminDishScoreRow, FavoriteAlertStatus } from '@ut-dining/core';
import { adminClient } from './client';

export const fetchFavoriteAlertStatus = async (): Promise<FavoriteAlertStatus | null> => {
  const { data, error } = await adminClient.rpc('favorite_alert_status');
  if (error) return null;
  return (data ?? { latest: null }) as unknown as FavoriteAlertStatus;
};

export const fetchDishScores = async (): Promise<{
  rows: AdminDishScoreRow[];
  minRatings: number;
}> => {
  const [scores, settings] = await Promise.all([
    adminClient.rpc('admin_dish_scores'),
    adminClient
      .from('app_information')
      .select('min_dish_ratings')
      .order('created_at')
      .limit(1)
      .maybeSingle(),
  ]);
  if (scores.error) throw new Error(scores.error.message);
  if (settings.error) throw new Error(settings.error.message);
  return { rows: scores.data ?? [], minRatings: settings.data?.min_dish_ratings ?? 1 };
};
