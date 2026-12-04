import type { AdminDishScoreRow, FavoriteAlertStatus } from '@ut-dining/core';
import { adminClient } from './client';

export const fetchFavoriteAlertStatus = async (): Promise<FavoriteAlertStatus | null> => {
  const { data, error } = await adminClient.rpc('favorite_alert_status');
  if (error) return null;
  return (data ?? { latest: null }) as unknown as FavoriteAlertStatus;
};

export const fetchDishScores = async (): Promise<AdminDishScoreRow[]> => {
  const { data, error } = await adminClient.rpc('admin_dish_scores');
  if (error) throw new Error(error.message);
  return data ?? [];
};
