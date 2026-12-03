import { getOrCreateDeviceId } from '~/services/device/deviceId';
import { currentAppVersion } from '~/services/rating/rating';
import { log } from '~/utils/log';
import type { ReportKind, SendOutcome } from '~/utils/reportForm';
import { supabase } from '~/utils/supabase';

export interface ReportInput {
  locationId: string;
  kind: ReportKind;
  detail: string | null;
  note: string | null;
  foodName?: string;
  menuDate?: string;
  meal?: string;
}

const OUTCOMES: readonly SendOutcome[] = ['sent', 'duplicate', 'limited'];

export const submitReport = async (input: ReportInput): Promise<SendOutcome> => {
  const { data, error } = await supabase.rpc('submit_data_report', {
    p_device_id: getOrCreateDeviceId(),
    p_location_id: input.locationId,
    p_kind: input.kind,
    p_detail: input.detail ?? undefined,
    p_note: input.note ?? undefined,
    p_food_name: input.foodName,
    p_menu_date: input.menuDate,
    p_meal: input.meal,
    p_app_version: currentAppVersion(),
  });
  if (error) {
    log.warn('Could not send a report', { error });
    return 'failed';
  }
  return OUTCOMES.find((outcome) => outcome === data) ?? 'failed';
};
