import type { CrowdLevel, CrowdNowRow, CurveRow, LineMinutes } from '@ut-dining/core';
import { anonymousClient, ensureAnonymousSession } from '~/services/account/anonymousSession';
import { log } from '~/utils/log';
import { supabase } from '~/utils/supabase';

export type CrowdReportOutcome = 'sent' | 'limited' | 'failed';

export const fetchCrowdNow = async (): Promise<CrowdNowRow[]> => {
  const { data, error } = await supabase.rpc('crowd_now');
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    location_id: row.location_id,
    recent: row.recent,
    usual: row.usual,
    peak: row.peak,
    reports: row.reports,
  }));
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
