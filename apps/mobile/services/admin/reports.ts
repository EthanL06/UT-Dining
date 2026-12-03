import type { ReportRow, ReportStatus } from '@ut-dining/core';
import { adminClient } from './client';

const REPORT_COLUMNS =
  'id, location_id, location_name, food_name, kind, detail, note, menu_date, meal, app_version, device_id, status, created_at';

export const fetchAdminReports = async (status: ReportStatus): Promise<ReportRow[]> => {
  const { data, error } = await adminClient
    .from('data_reports')
    .select(REPORT_COLUMNS)
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
};

export const setAdminReportStatus = async (ids: number[], status: ReportStatus) => {
  const { error } = await adminClient
    .from('data_reports')
    .update({ status, resolved_at: status === 'open' ? null : new Date().toISOString() })
    .in('id', ids);
  if (error) throw new Error(error.message);
};
