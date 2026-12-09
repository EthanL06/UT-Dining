import {
  type CrowdLevel,
  type CurveRow,
  type LineMinutes,
  readCrowdSettings,
} from '@ut-dining/core';
import { anonymousClient, ensureAnonymousSession } from '~/services/account/anonymousSession';
import type { CrowdSnapshot } from '~/utils/crowdView';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';

export type CrowdReportOutcome = 'sent' | 'limited' | 'failed';

const fetchCrowdSettings = async () => {
  const { data, error } = await supabase.rpc('crowd_settings');
  if (error)
    log.warn('How Busy settings did not load, using the defaults', { error: error.message });
  return readCrowdSettings(error ? null : data);
};

export const fetchCrowdNow = async (): Promise<CrowdSnapshot> => {
  const [{ data, error }, settings] = await Promise.all([
    supabase.rpc('crowd_now'),
    fetchCrowdSettings(),
  ]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((row) => ({
    location_id: row.location_id,
    recent: row.recent,
    usual: row.usual,
    peak: row.peak,
    reports: row.reports,
  }));
  return { rows, settings };
};

export const fetchCrowdCurve = async (locationId: string): Promise<CurveRow[]> => {
  const { data, error } = await supabase.rpc('crowd_curve', { p_location_id: locationId });
  if (error) throw new Error(error.message);
  return data ?? [];
};

export const sendCrowdReport = async (
  locationId: string,
  level: CrowdLevel,
  line: LineMinutes | null,
): Promise<CrowdReportOutcome> => {
  try {
    await ensureAnonymousSession();
    const { data, error } = await anonymousClient.rpc('report_crowd', {
      p_location_id: locationId,
      p_level: level,
      p_line_minutes: line ?? undefined,
    });
    if (error) throw new Error(error.message);
    return data === 'sent' || data === 'limited' ? data : 'failed';
  } catch (error) {
    log.warn('Could not send a crowd report', { error });
    return 'failed';
  }
};
