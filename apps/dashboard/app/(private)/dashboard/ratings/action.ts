'use server';

import { type DishLinkResult, toDishLinkResult } from '@ut-dining/core';
import { revalidatePath } from 'next/cache';
import { log } from '@/lib/log';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export async function updateMinDishRatings(value: number): Promise<number> {
  if (!Number.isInteger(value) || value < 1) throw new Error('Use a whole number of 1 or more');
  const supabase = await createAdminClient();
  const { data: existing, error: fetchError } = await supabase
    .from('app_information')
    .select('id')
    .order('created_at')
    .limit(1)
    .single();
  if (fetchError) {
    log.error('Error loading app settings:', fetchError);
    throw new Error('App settings did not load');
  }
  const { data, error } = await supabase
    .from('app_information')
    .update({ min_dish_ratings: value, updated_at: new Date().toISOString() })
    .eq('id', existing.id)
    .select('min_dish_ratings')
    .single();
  if (error) {
    log.error('Error saving minimum dish ratings:', error);
    throw new Error('The minimum did not save');
  }
  revalidatePath('/dashboard/ratings');
  return data.min_dish_ratings;
}

type DishAction = { success: true; result: DishLinkResult } | { success: false; message: string };

const runDishAction = async (
  call: (
    supabase: Awaited<ReturnType<typeof createClient>>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<DishAction> => {
  const supabase = await createClient();
  const { data, error } = await call(supabase);
  if (error) {
    log.error('Dish link action failed:', error);
    return { success: false, message: error.message };
  }
  revalidatePath('/dashboard/ratings');
  return { success: true, result: toDishLinkResult(data) };
};

export async function linkDish(dishId: number, toDishId: number): Promise<DishAction> {
  return runDishAction((supabase) =>
    supabase.rpc('admin_link_dish', { p_dish_id: dishId, p_to_dish_id: toDishId }),
  );
}

export async function unlinkDish(dishId: number): Promise<DishAction> {
  return runDishAction((supabase) => supabase.rpc('admin_unlink_dish', { p_dish_id: dishId }));
}

export async function dismissDishRename(dishId: number, otherDishId: number): Promise<DishAction> {
  return runDishAction((supabase) =>
    supabase.rpc('admin_dismiss_dish_rename', { p_dish_id: dishId, p_other_dish_id: otherDishId }),
  );
}
