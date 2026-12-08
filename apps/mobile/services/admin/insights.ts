import {
  type AdminDishScoreRow,
  type DishLinkResult,
  type DishRenameCandidate,
  type FavoriteAlertStatus,
  type LinkedDish,
  toDishLinkResult,
} from '@ut-dining/core';
import { adminClient } from './client';

export const fetchFavoriteAlertStatus = async (): Promise<FavoriteAlertStatus | null> => {
  const { data, error } = await adminClient.rpc('favorite_alert_status');
  if (error) return null;
  return (data ?? { latest: null }) as unknown as FavoriteAlertStatus;
};

export const fetchDishScores = async (): Promise<{
  rows: AdminDishScoreRow[];
  minRatings: number;
  renames: DishRenameCandidate[];
  linked: LinkedDish[];
}> => {
  const [scores, settings, renames, linked] = await Promise.all([
    adminClient.rpc('admin_dish_scores'),
    adminClient
      .from('app_information')
      .select('min_dish_ratings')
      .order('created_at')
      .limit(1)
      .maybeSingle(),
    adminClient.rpc('admin_dish_rename_candidates'),
    adminClient.rpc('admin_linked_dishes'),
  ]);
  if (scores.error) throw new Error(scores.error.message);
  if (settings.error) throw new Error(settings.error.message);
  return {
    rows: scores.data ?? [],
    minRatings: settings.data?.min_dish_ratings ?? 1,
    renames: renames.data ?? [],
    linked: linked.data ?? [],
  };
};

export type DishLinkAction =
  | { kind: 'link'; dishId: number; toDishId: number }
  | { kind: 'unlink'; dishId: number }
  | { kind: 'dismiss'; dishId: number; otherDishId: number };

const callDishLinkAction = (action: DishLinkAction) => {
  switch (action.kind) {
    case 'link':
      return adminClient.rpc('admin_link_dish', {
        p_dish_id: action.dishId,
        p_to_dish_id: action.toDishId,
      });
    case 'unlink':
      return adminClient.rpc('admin_unlink_dish', { p_dish_id: action.dishId });
    case 'dismiss':
      return adminClient.rpc('admin_dismiss_dish_rename', {
        p_dish_id: action.dishId,
        p_other_dish_id: action.otherDishId,
      });
  }
};

export const runDishLinkAction = async (action: DishLinkAction): Promise<DishLinkResult> => {
  const { data, error } = await callDishLinkAction(action);
  if (error) throw new Error(error.message);
  return toDishLinkResult(data);
};
