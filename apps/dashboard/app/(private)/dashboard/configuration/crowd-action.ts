'use server';

import { type CrowdSettings, crowdSettingsError, readCrowdSettings } from '@ut-dining/core';
import type { Json } from '@ut-dining/supabase';
import { revalidatePath } from 'next/cache';
import { log } from '@/lib/log';
import { createAdminClient } from '@/lib/supabase/server';

const loadRow = async () => {
  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from('app_information')
    .select('id, crowd_settings')
    .order('created_at')
    .limit(1)
    .single();
  if (error) {
    log.error('Error loading How Busy settings:', error);
    throw new Error('How Busy settings did not load');
  }
  return { supabase, row: data };
};

export async function getCrowdSettings(): Promise<CrowdSettings> {
  const { row } = await loadRow();
  return readCrowdSettings(row.crowd_settings);
}

export async function saveCrowdSettings(settings: CrowdSettings): Promise<CrowdSettings> {
  const problem = crowdSettingsError(settings);
  if (problem) throw new Error(problem);
  const { supabase, row } = await loadRow();
  const { data, error } = await supabase
    .from('app_information')
    .update({
      crowd_settings: { ...settings } as unknown as NonNullable<Json>,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .select('crowd_settings')
    .single();
  if (error) {
    log.error('Error saving How Busy settings:', error);
    throw new Error('How Busy settings did not save');
  }
  revalidatePath('/dashboard/configuration');
  return readCrowdSettings(data.crowd_settings);
}
