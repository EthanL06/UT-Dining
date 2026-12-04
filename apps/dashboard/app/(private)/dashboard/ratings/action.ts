'use server';

import { revalidatePath } from 'next/cache';
import { log } from '@/lib/log';
import { createAdminClient } from '@/lib/supabase/server';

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
