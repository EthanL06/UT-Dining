import type { Json } from '@ut-dining/supabase';
import { type ServerSettings, type SettingsChanges, toServerSettings } from '~/utils/adminSettings';
import { adminClient } from './client';

const COLUMNS =
  'id, feature_switches, update_message, min_dish_ratings, app_version, crowd_settings';

export const fetchServerSettings = async (): Promise<ServerSettings> => {
  const { data, error } = await adminClient
    .from('app_information')
    .select(COLUMNS)
    .order('created_at')
    .limit(1)
    .single();
  if (error) throw new Error(error.message);
  return toServerSettings(data);
};

export const saveServerSettings = async (
  id: string,
  changes: SettingsChanges,
): Promise<ServerSettings> => {
  const { feature_switches, crowd_settings, ...rest } = changes;
  const { data, error } = await adminClient
    .from('app_information')
    .update({
      ...rest,
      ...(feature_switches === undefined
        ? {}
        : { feature_switches: feature_switches as NonNullable<Json> }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return toServerSettings(data);
};
