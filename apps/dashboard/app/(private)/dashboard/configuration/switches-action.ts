'use server';

import {
  cleanUpdateMessage,
  type FeatureSwitch,
  type FeatureSwitches,
  isFeatureSwitch,
  readFeatureSwitches,
  withFeatureSwitch,
} from '@ut-dining/core';
import type { Json } from '@ut-dining/supabase';
import { revalidatePath } from 'next/cache';
import { log } from '@/lib/log';
import { createAdminClient } from '@/lib/supabase/server';

export interface SwitchSettings {
  switches: FeatureSwitches;
  updateMessage: string | null;
  requiredVersion: string;
}

const loadRow = async () => {
  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from('app_information')
    .select('id, feature_switches, update_message, app_version')
    .order('created_at')
    .limit(1)
    .single();
  if (error) {
    log.error('Error loading app settings:', error);
    throw new Error('App settings did not load');
  }
  return { supabase, row: data };
};

export async function getSwitchSettings(): Promise<SwitchSettings> {
  const { row } = await loadRow();
  return {
    switches: readFeatureSwitches(row.feature_switches),
    updateMessage: row.update_message,
    requiredVersion: row.app_version,
  };
}

export async function setFeatureSwitch(
  key: FeatureSwitch,
  enabled: boolean,
): Promise<FeatureSwitches> {
  if (!isFeatureSwitch(key)) throw new Error('Unknown feature switch');
  const { supabase, row } = await loadRow();
  const next = withFeatureSwitch(row.feature_switches, key, enabled);
  const { data, error } = await supabase
    .from('app_information')
    .update({ feature_switches: next as NonNullable<Json>, updated_at: new Date().toISOString() })
    .eq('id', row.id)
    .select('feature_switches')
    .single();
  if (error) {
    log.error('Error saving a feature switch:', error);
    throw new Error('The switch did not save');
  }
  revalidatePath('/dashboard/configuration');
  return readFeatureSwitches(data.feature_switches);
}

export async function saveUpdateMessage(message: string): Promise<string | null> {
  const { supabase, row } = await loadRow();
  const { data, error } = await supabase
    .from('app_information')
    .update({ update_message: cleanUpdateMessage(message), updated_at: new Date().toISOString() })
    .eq('id', row.id)
    .select('update_message')
    .single();
  if (error) {
    log.error('Error saving the update message:', error);
    throw new Error('The update message did not save');
  }
  revalidatePath('/dashboard/configuration');
  return data.update_message;
}
