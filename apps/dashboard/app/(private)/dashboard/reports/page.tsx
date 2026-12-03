import { type ReportPlace, ReportsView } from '@/components/dashboard/reports/reports-view';
import { groupReports, parseReportStatus, type ReportRow } from '@/lib/reports/reports';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const status = parseReportStatus(params.status);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('data_reports')
    .select(
      'id, location_id, location_name, food_name, kind, detail, note, menu_date, meal, app_version, device_id, status, created_at',
    )
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(500);
  const reports = (data ?? []) as ReportRow[];
  const selectedKey = typeof params.group === 'string' ? params.group : undefined;
  const groups = groupReports(reports);
  const selected = groups.find((group) => group.key === selectedKey) ?? groups[0] ?? null;

  const place: ReportPlace | null = selected?.locationId
    ? (
        await supabase
          .from('location')
          .select('regular_service_hours, address, updated_at')
          .eq('id', selected.locationId)
          .maybeSingle()
      ).data
    : null;

  return (
    <ReportsView
      reports={reports}
      status={status}
      selectedKey={selected?.key}
      place={place}
      error={error ? { message: error.message } : null}
    />
  );
}
